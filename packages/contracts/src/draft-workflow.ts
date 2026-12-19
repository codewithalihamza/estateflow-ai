import { z } from 'zod';

import { RecordTypeSchema, StructuredRecordSchema } from './agent/records';
import { DepartmentSchema } from './departments';
import type { DraftStatus, InboxProcessingStatus } from './inbox';

export const ReviewWorkflowStatusSchema = z.enum([
  'PROCESSING',
  'NEEDS_CLARIFICATION',
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED',
]);

export type ReviewWorkflowStatus = z.infer<typeof ReviewWorkflowStatusSchema>;

const evidenceQuoteSchema = z.object({
  field: z.string().min(1),
  quote: z.string().min(1),
});

const conflictingFieldSchema = z.object({
  field: z.string().min(1),
  values: z.array(z.string()).min(2),
  evidence: z.array(z.string()).default([]),
});

/** Persisted draft JSON envelope (AI + staff edits). */
export const DraftStoredPayloadSchema = z
  .object({
    recordType: RecordTypeSchema,
    structuredRecord: StructuredRecordSchema,
    evidence: z.array(evidenceQuoteSchema).default([]),
    conflictingFields: z.array(conflictingFieldSchema).default([]),
    toolCallsSummary: z.array(z.string()).default([]),
    businessLookups: z.array(z.record(z.unknown())).default([]),
    reviewStatus: z.literal('PENDING_REVIEW').optional(),
    needsClarification: z.boolean().optional(),
    staffClarificationRequested: z.boolean().optional(),
    departmentCode: z.string().optional(),
    agentModel: z.string().optional(),
  })
  .passthrough();

export type DraftStoredPayload = z.infer<typeof DraftStoredPayloadSchema>;

export const StaffDraftPatchBodySchema = z.object({
  structuredRecord: StructuredRecordSchema,
});

export type StaffDraftPatchBody = z.infer<typeof StaffDraftPatchBodySchema>;

export const StaffChangeDepartmentBodySchema = z.object({
  department: DepartmentSchema,
});

export type StaffChangeDepartmentBody = z.infer<typeof StaffChangeDepartmentBodySchema>;

export const StaffRequestClarificationBodySchema = z.object({
  question: z.string().min(3).max(2000),
});

export type StaffRequestClarificationBody = z.infer<typeof StaffRequestClarificationBodySchema>;

export const StaffRejectDraftBodySchema = z.object({
  reason: z.string().max(2000).optional(),
});

export type StaffRejectDraftBody = z.infer<typeof StaffRejectDraftBodySchema>;

export function computeReviewWorkflowStatus(input: {
  processingStatus: InboxProcessingStatus;
  draftStatus?: DraftStatus;
  needsClarification?: boolean;
  staffClarificationRequested?: boolean;
  clarificationQuestions?: string[];
}): ReviewWorkflowStatus {
  if (input.draftStatus === 'approved') return 'APPROVED';
  if (input.draftStatus === 'rejected') return 'REJECTED';
  if (input.processingStatus === 'processing' || input.processingStatus === 'received') {
    return 'PROCESSING';
  }
  if (input.draftStatus === 'pending_approval') {
    const hasClarification =
      input.needsClarification === true ||
      input.staffClarificationRequested === true ||
      (input.clarificationQuestions?.length ?? 0) > 0;
    return hasClarification ? 'NEEDS_CLARIFICATION' : 'PENDING_REVIEW';
  }
  return 'PROCESSING';
}

export function parseDraftStoredPayload(value: unknown): DraftStoredPayload | null {
  const parsed = DraftStoredPayloadSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}