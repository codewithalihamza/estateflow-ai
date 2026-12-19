import { z } from 'zod';

import { DepartmentSchema } from './departments';

export const InboundChannelSchema = z.enum([
  'text',
  'voice_note',
  'image',
  'bank_sms',
  'email',
]);

export type InboundChannel = z.infer<typeof InboundChannelSchema>;

export const InboxProcessingStatusSchema = z.enum([
  'received',
  'processing',
  'draft_ready',
  'archived',
]);

export type InboxProcessingStatus = z.infer<typeof InboxProcessingStatusSchema>;

export const DraftStatusSchema = z.enum(['pending_approval', 'approved', 'rejected']);

export type DraftStatus = z.infer<typeof DraftStatusSchema>;

export const AttachmentSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(['image', 'audio', 'document']),
  mimeType: z.string().nullable(),
  sizeBytes: z.number().int().nonnegative().nullable(),
  downloadUrl: z.string().url(),
});

export type Attachment = z.infer<typeof AttachmentSchema>;

export const InboundMessageSchema = z.object({
  id: z.string().uuid(),
  channel: InboundChannelSchema,
  receivedAt: z.string().datetime(),
  rawPreview: z.string().max(2000).optional(),
  processingStatus: InboxProcessingStatusSchema,
  draftStatus: DraftStatusSchema.optional(),
  classification: z
    .object({
      department: DepartmentSchema,
      confidence: z.number().min(0).max(1),
    })
    .optional(),
});

export type InboundMessage = z.infer<typeof InboundMessageSchema>;

export const InboxMessageDetailSchema = InboundMessageSchema.extend({
  rawText: z.string(),
  attachments: z.array(AttachmentSchema),
  draft: z
    .object({
      id: z.string().uuid(),
      department: DepartmentSchema,
      summary: z.string(),
      extracted: z.record(z.unknown()),
      extractionConfidence: z.number().min(0).max(1).nullable(),
      missingFields: z.array(z.string()),
      clarificationQuestions: z.array(z.string()),
      status: DraftStatusSchema,
      createdAt: z.string().datetime(),
    })
    .optional(),
});

export type InboxMessageDetail = z.infer<typeof InboxMessageDetailSchema>;

export const StaffDraftSchema = z.object({
  id: z.string().uuid(),
  messageId: z.string().uuid(),
  department: DepartmentSchema,
  summary: z.string(),
  extracted: z.record(z.unknown()),
  status: DraftStatusSchema,
  createdAt: z.string().datetime(),
});

export type StaffDraft = z.infer<typeof StaffDraftSchema>;

export const CreateTextMessageBodySchema = z.object({
  text: z.string().min(1).max(20_000),
  channel: z.enum(['text', 'bank_sms', 'email']).default('text'),
});

export type CreateTextMessageBody = z.infer<typeof CreateTextMessageBodySchema>;