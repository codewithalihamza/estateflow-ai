import {
  CreateTextMessageBodySchema,
  InboxDetailResponseSchema,
  InboxListQuerySchema,
  InboxListResponseSchema,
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

import { apiEnv } from '../env';
import { mapInboundListItem, mapInboxDetail } from './inbox.mapper';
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
  constructor(private readonly processor: InboxProcessorService) {}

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

  async updateDraftExtracted(messageId: string, extracted: Record<string, unknown>) {
    const draft = await prisma.draftRecord.findUnique({ where: { inboxMessageId: messageId } });
    if (!draft) throw new NotFoundException('Draft not found');
    if (draft.status !== 'pending_approval') {
      throw new ConflictException('Only pending drafts can be edited');
    }
    await prisma.draftRecord.update({
      where: { id: draft.id },
      data: { extracted: extracted as Prisma.InputJsonValue },
    });
    return this.getMessage(messageId);
  }

  async approve(messageId: string) {
    const draft = await prisma.draftRecord.findUnique({ where: { inboxMessageId: messageId } });
    if (!draft) throw new NotFoundException('Draft not found');
    if (draft.status !== 'pending_approval') {
      throw new ConflictException('Draft is not pending approval');
    }
    const staffId = apiEnv.DEFAULT_STAFF_USER_ID;
    await prisma.draftRecord.update({
      where: { id: draft.id },
      data: {
        status: 'approved',
        approvedById: staffId,
        approvedAt: new Date(),
      },
    });
    await prisma.auditLog.create({
      data: {
        action: 'draft_approved',
        entityType: 'draft_records',
        entityId: draft.id,
        userId: staffId,
        metadata: { inboxMessageId: messageId },
      },
    });
    return this.getMessage(messageId);
  }

  async reject(messageId: string) {
    const draft = await prisma.draftRecord.findUnique({ where: { inboxMessageId: messageId } });
    if (!draft) throw new NotFoundException('Draft not found');
    if (draft.status !== 'pending_approval') {
      throw new ConflictException('Draft is not pending approval');
    }
    const staffId = apiEnv.DEFAULT_STAFF_USER_ID;
    await prisma.draftRecord.update({
      where: { id: draft.id },
      data: {
        status: 'rejected',
        rejectedById: staffId,
        rejectedAt: new Date(),
      },
    });
    await prisma.auditLog.create({
      data: {
        action: 'draft_rejected',
        entityType: 'draft_records',
        entityId: draft.id,
        userId: staffId,
        metadata: { inboxMessageId: messageId },
      },
    });
    return this.getMessage(messageId);
  }
}