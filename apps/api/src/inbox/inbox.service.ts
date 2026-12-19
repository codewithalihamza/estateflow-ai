import {
  CreateTextMessageBodySchema,
  InboxDetailResponseSchema,
  InboxListQuerySchema,
  InboxListResponseSchema,
  StaffChangeDepartmentBodySchema,
  StaffDraftPatchBodySchema,
  StaffRejectDraftBodySchema,
  StaffRequestClarificationBodySchema,
  type Department,
} from '@estateflow/contracts';
import { prisma } from '@estateflow/db';
import type { Prisma } from '@prisma/client';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

import { StaffContextService } from '../auth/staff-context.service';
import { apiEnv } from '../env';
import { DraftApprovalService } from './draft-approval.service';
import { loadDraftPayload, mergePayloadUpdate, normalizeDraftForApproval } from './draft-payload';
import { mapInboundListItem, mapInboxDetail, parseDepartmentSlug } from './inbox.mapper';
import { InboxProcessorService } from './inbox.processor';

const messageInclude = {
  department: true,
  attachments: true,
  draftRecord: { include: { department: true } },
} as const;

const ALLOWED_UPLOADS: Record<string, 'image' | 'audio'> = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'audio/mpeg': 'audio',
  'audio/wav': 'audio',
  'audio/webm': 'audio',
  'audio/ogg': 'audio',
};

@Injectable()
export class InboxService {
  constructor(
    private readonly processor: InboxProcessorService,
    private readonly staffContext: StaffContextService,
    private readonly draftApproval: DraftApprovalService,
  ) {}

  private apiPublicUrl() {
    return apiEnv.API_PUBLIC_URL;
  }

  async listInbox(queryInput: unknown) {
    const query = InboxListQuerySchema.parse(queryInput ?? {});
    const where: {
      OR?: { rawText: { contains: string; mode: 'insensitive' } }[];
      department?: { slug: Department };
      draftRecord?: { status: 'pending_approval' | 'approved' | 'rejected' };
    } = {};

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [{ rawText: { contains: term, mode: 'insensitive' } }];
    }
    if (query.department) {
      where.department = { slug: query.department };
    }
    if (query.draftStatus) {
      where.draftRecord = { status: query.draftStatus };
    }

    const rows = await prisma.inboxMessage.findMany({
      where,
      include: messageInclude,
      orderBy: { receivedAt: 'desc' },
      take: 100,
    });

    return InboxListResponseSchema.parse({
      items: rows.map((row) => mapInboundListItem(row)),
    });
  }

  async getMessage(id: string) {
    const row = await prisma.inboxMessage.findUnique({
      where: { id },
      include: messageInclude,
    });
    if (!row) throw new NotFoundException('Message not found');
    return InboxDetailResponseSchema.parse(mapInboxDetail(row, this.apiPublicUrl()));
  }

  async createTextMessage(body: unknown) {
    const parsed = CreateTextMessageBodySchema.parse(body);
    const row = await prisma.inboxMessage.create({
      data: {
        sourceType: parsed.channel,
        rawText: parsed.text,
        receivedAt: new Date(),
        status: 'received',
      },
      include: messageInclude,
    });

    await this.processor.processMessage(row.id);
    return this.getMessage(row.id);
  }

  async uploadMedia(file: Express.Multer.File | undefined, kind: 'image' | 'voice_note') {
    if (!file) throw new BadRequestException('File is required');
    const mime = file.mimetype;
    const mapped = ALLOWED_UPLOADS[mime];
    if (!mapped) throw new BadRequestException(`Unsupported file type: ${mime}`);
    if (kind === 'voice_note' && mapped !== 'audio') {
      throw new BadRequestException('Voice uploads must be audio files');
    }
    if (kind === 'image' && mapped !== 'image') {
      throw new BadRequestException('Image uploads must be image files');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException('File exceeds 10MB limit');
    }

    const uploadDir = path.join(apiEnv.UPLOAD_DIR);
    await mkdir(uploadDir, { recursive: true });
    const ext = path.extname(file.originalname) || (mapped === 'image' ? '.jpg' : '.webm');
    const fileName = `${randomUUID()}${ext}`;
    const storagePath = path.join(uploadDir, fileName);
    await writeFile(storagePath, file.buffer);

    const caption = kind === 'image' ? 'Image attachment uploaded by staff' : 'Voice note uploaded by staff';

    const row = await prisma.inboxMessage.create({
      data: {
        sourceType: kind,
        rawText: caption,
        receivedAt: new Date(),
        status: 'received',
        attachments: {
          create: {
            kind: mapped,
            storagePath,
            mimeType: mime,
            sizeBytes: file.size,
          },
        },
      },
      include: messageInclude,
    });

    await this.processor.processMessage(row.id);
    return this.getMessage(row.id);
  }

  private async requirePendingDraft(messageId: string, headers: Record<string, string | string[] | undefined>) {
    const staff = await this.staffContext.resolve(headers);
    const draft = await prisma.draftRecord.findUnique({
      where: { inboxMessageId: messageId },
      include: { department: true },
    });
    if (!draft) throw new NotFoundException('Draft not found');
    if (draft.status !== 'pending_approval') {
      throw new ConflictException('Only pending drafts can be modified');
    }
    const dept = parseDepartmentSlug(draft.department.slug);
    if (!dept) throw new BadRequestException('Draft department invalid');
    this.staffContext.assertCanReviewDraft(staff, dept);
    return { draft, staff, department: dept };
  }

  async updateDraftExtracted(
    messageId: string,
    body: unknown,
    headers: Record<string, string | string[] | undefined>,
  ) {
    const parsed = StaffDraftPatchBodySchema.parse(body);
    const { draft, staff } = await this.requirePendingDraft(messageId, headers);
    const merged = mergePayloadUpdate(draft.extracted, parsed);

    await prisma.$transaction(async (tx) => {
      await tx.draftRecord.update({
        where: { id: draft.id },
        data: { extracted: merged as Prisma.InputJsonValue },
      });
      await tx.auditLog.create({
        data: {
          action: 'draft_edited',
          entityType: 'draft_records',
          entityId: draft.id,
          userId: staff.id,
          metadata: { inboxMessageId: messageId, recordType: merged.recordType },
        },
      });
    });

    return this.getMessage(messageId);
  }

  async changeDraftDepartment(
    messageId: string,
    body: unknown,
    headers: Record<string, string | string[] | undefined>,
  ) {
    const parsed = StaffChangeDepartmentBodySchema.parse(body);
    const { draft, staff } = await this.requirePendingDraft(messageId, headers);

    const departmentRow = await prisma.department.findUnique({ where: { slug: parsed.department } });
    if (!departmentRow) throw new BadRequestException('Unknown department');

    await prisma.$transaction(async (tx) => {
      await tx.draftRecord.update({
        where: { id: draft.id },
        data: { departmentId: departmentRow.id },
      });
      await tx.inboxMessage.update({
        where: { id: messageId },
        data: { departmentId: departmentRow.id },
      });
      await tx.auditLog.create({
        data: {
          action: 'draft_department_changed',
          entityType: 'draft_records',
          entityId: draft.id,
          userId: staff.id,
          metadata: { inboxMessageId: messageId, department: parsed.department },
        },
      });
    });

    return this.getMessage(messageId);
  }

  async requestClarification(
    messageId: string,
    body: unknown,
    headers: Record<string, string | string[] | undefined>,
  ) {
    const parsed = StaffRequestClarificationBodySchema.parse(body);
    const { draft, staff } = await this.requirePendingDraft(messageId, headers);
    const existing = loadDraftPayload(draft.extracted);
    const questions = Array.isArray(draft.clarificationQuestions)
      ? [...(draft.clarificationQuestions as string[]), parsed.question]
      : [parsed.question];

    const extracted = existing
      ? ({
          ...existing,
          staffClarificationRequested: true,
          needsClarification: true,
        } as Prisma.InputJsonValue)
      : ({
          ...(typeof draft.extracted === 'object' && draft.extracted ? draft.extracted : {}),
          staffClarificationRequested: true,
          needsClarification: true,
        } as Prisma.InputJsonValue);

    await prisma.$transaction(async (tx) => {
      await tx.draftRecord.update({
        where: { id: draft.id },
        data: {
          clarificationQuestions: questions,
          extracted,
        },
      });
      await tx.auditLog.create({
        data: {
          action: 'draft_clarification_requested',
          entityType: 'draft_records',
          entityId: draft.id,
          userId: staff.id,
          metadata: { inboxMessageId: messageId, question: parsed.question },
        },
      });
    });

    return this.getMessage(messageId);
  }

  async approve(
    messageId: string,
    headers: Record<string, string | string[] | undefined>,
  ) {
    const staff = await this.staffContext.resolve(headers);
    const draft = await prisma.draftRecord.findUnique({
      where: { inboxMessageId: messageId },
      include: { department: true },
    });
    if (!draft) throw new NotFoundException('Draft not found');

    const dept = parseDepartmentSlug(draft.department.slug);
    if (!dept) throw new BadRequestException('Draft department invalid');
    this.staffContext.assertCanReviewDraft(staff, dept);

    const payload = normalizeDraftForApproval(draft.extracted);
    if (!payload) {
      throw new BadRequestException('Draft is missing a valid structured record for approval');
    }

    await prisma.$transaction(async (tx) => {
      const updated = await tx.draftRecord.updateMany({
        where: { id: draft.id, status: 'pending_approval' },
        data: {
          status: 'approved',
          approvedById: staff.id,
          approvedAt: new Date(),
        },
      });
      if (updated.count !== 1) {
        throw new ConflictException('Draft is not pending approval');
      }

      await this.draftApproval.commitApprovedRecord(tx, draft.id, payload, staff.id);

      await tx.auditLog.create({
        data: {
          action: 'draft_approved',
          entityType: 'draft_records',
          entityId: draft.id,
          userId: staff.id,
          metadata: { inboxMessageId: messageId },
        },
      });
    });

    return this.getMessage(messageId);
  }

  async reject(
    messageId: string,
    body: unknown,
    headers: Record<string, string | string[] | undefined>,
  ) {
    const parsed = StaffRejectDraftBodySchema.safeParse(body ?? {});
    const reason = parsed.success ? parsed.data.reason : undefined;
    const staff = await this.staffContext.resolve(headers);
    const draft = await prisma.draftRecord.findUnique({
      where: { inboxMessageId: messageId },
      include: { department: true },
    });
    if (!draft) throw new NotFoundException('Draft not found');

    const dept = parseDepartmentSlug(draft.department.slug);
    if (!dept) throw new BadRequestException('Draft department invalid');
    this.staffContext.assertCanReviewDraft(staff, dept);

    await prisma.$transaction(async (tx) => {
      const updated = await tx.draftRecord.updateMany({
        where: { id: draft.id, status: 'pending_approval' },
        data: {
          status: 'rejected',
          rejectedById: staff.id,
          rejectedAt: new Date(),
        },
      });
      if (updated.count !== 1) {
        throw new ConflictException('Draft is not pending approval');
      }

      await tx.auditLog.create({
        data: {
          action: 'draft_rejected',
          entityType: 'draft_records',
          entityId: draft.id,
          userId: staff.id,
          metadata: { inboxMessageId: messageId, reason: reason ?? null },
        },
      });
    });

    return this.getMessage(messageId);
  }
}