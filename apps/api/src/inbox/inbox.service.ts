import {
  CreateTextMessageBodySchema,
  InboxDetailResponseSchema,
  InboxListQuerySchema,
  InboxListResponseSchema,
  MediaIngestionMetaSchema,
  StaffChangeDepartmentBodySchema,
  StaffDraftPatchBodySchema,
  StaffRejectDraftBodySchema,
  StaffRequestClarificationBodySchema,
  type Attachment,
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
import { StaffContextService } from '../auth/staff-context.service';
import { apiEnv } from '../config/env';
import { InboxStorageService } from '../storage/inbox-storage.service';
import { DraftApprovalService } from './draft-approval.service';
import { loadDraftPayload, mergePayloadUpdate, normalizeDraftForApproval } from './draft-payload';
import {
  assertImageMime,
  assertUploadSize,
  assertVoiceMime,
} from './validation/inbox-upload.validation';
import { mapInboundListItem, mapInboxDetail, mapAttachmentBase, parseDepartmentSlug } from './inbox.mapper';
import { inboxNeedsExtraction } from './inbox-extraction-state';
import { InboxProcessorService } from './inbox.processor';

const messageInclude = {
  department: true,
  attachments: true,
  draftRecord: { include: { department: true } },
} as const;

@Injectable()
export class InboxService {
  constructor(
    private readonly processor: InboxProcessorService,
    private readonly staffContext: StaffContextService,
    private readonly draftApproval: DraftApprovalService,
    private readonly inboxStorage: InboxStorageService,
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
    let row = await prisma.inboxMessage.findUnique({
      where: { id },
      include: messageInclude,
    });
    if (!row) throw new NotFoundException('Message not found');

    if (
      inboxNeedsExtraction({
        status: row.status,
        hasDraft: Boolean(row.draftRecord),
        updatedAt: row.updatedAt,
      })
    ) {
      await this.processor.processMessage(id);
      row = await prisma.inboxMessage.findUnique({
        where: { id },
        include: messageInclude,
      });
      if (!row) throw new NotFoundException('Message not found');
    }

    const mapped = mapInboxDetail(row, this.apiPublicUrl());
    mapped.attachments = await this.resolveAttachmentUrls(row.attachments);
    return InboxDetailResponseSchema.parse(mapped);
  }

  private async resolveAttachmentUrls(
    attachments: {
      id: string;
      kind: 'image' | 'audio' | 'document';
      mimeType: string | null;
      sizeBytes: number | null;
      storageBucket: string | null;
      storagePath: string;
      derivedText: string | null;
      ingestionMeta: unknown;
    }[],
  ): Promise<Attachment[]> {
    return Promise.all(
      attachments.map(async (att) => {
        const base = mapAttachmentBase(att, this.apiPublicUrl());
        const downloadUrl = await this.inboxStorage.createAuthorizedDownloadUrl({
          bucket: att.storageBucket,
          objectKey: att.storagePath,
        });
        const ingestion = MediaIngestionMetaSchema.safeParse(att.ingestionMeta);
        return {
          ...base,
          downloadUrl,
          derivedText: att.derivedText ?? undefined,
          ingestion: ingestion.success ? ingestion.data : undefined,
        };
      }),
    );
  }

  async getAttachmentDownloadUrl(
    attachmentId: string,
    headers: Record<string, string | string[] | undefined>,
  ) {
    await this.staffContext.resolve(headers);
    const attachment = await prisma.attachment.findUnique({
      where: { id: attachmentId },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');
    const url = await this.inboxStorage.createAuthorizedDownloadUrl({
      bucket: attachment.storageBucket,
      objectKey: attachment.storagePath,
    });
    return { url, expiresInSeconds: apiEnv.SUPABASE_SIGNED_URL_TTL_SECONDS };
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
    assertUploadSize(file.size);
    if (kind === 'voice_note') assertVoiceMime(mime);
    else assertImageMime(mime);

    const storageKind = kind === 'voice_note' ? 'audio' : 'image';
    const stored = await this.inboxStorage.putInboxObject(
      storageKind,
      mime,
      file.buffer,
      file.originalname,
    );

    const placeholder =
      kind === 'image'
        ? '[Image receipt uploaded — OCR pending]'
        : '[Voice note uploaded — transcription pending]';

    const row = await prisma.inboxMessage.create({
      data: {
        sourceType: kind,
        rawText: placeholder,
        receivedAt: new Date(),
        status: 'received',
        attachments: {
          create: {
            kind: storageKind,
            storageBucket: stored.bucket,
            storagePath: stored.objectKey,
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