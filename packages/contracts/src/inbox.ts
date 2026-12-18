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

export const InboundMessageSchema = z.object({
  id: z.string().uuid(),
  channel: InboundChannelSchema,
  receivedAt: z.string().datetime(),
  rawPreview: z.string().max(2000).optional(),
  classification: z
    .object({
      department: DepartmentSchema,
      confidence: z.number().min(0).max(1),
    })
    .optional(),
});

export type InboundMessage = z.infer<typeof InboundMessageSchema>;

export const StaffDraftSchema = z.object({
  id: z.string().uuid(),
  messageId: z.string().uuid(),
  department: DepartmentSchema,
  summary: z.string(),
  extracted: z.record(z.unknown()),
  status: z.enum(['pending_approval', 'approved', 'rejected']),
  createdAt: z.string().datetime(),
});

export type StaffDraft = z.infer<typeof StaffDraftSchema>;