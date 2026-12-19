import {
  computeReviewWorkflowStatus,
  parseDraftStoredPayload,
  type DraftStoredPayload,
  type RecordType,
  type ReviewWorkflowStatus,
} from '@estateflow/contracts';
import type { DraftStatus, InboxMessageStatus } from '@prisma/client';

export function loadDraftPayload(extracted: unknown): DraftStoredPayload | null {
  return parseDraftStoredPayload(extracted);
}

export function flattenStructuredData(payload: DraftStoredPayload | null): Record<string, unknown> {
  if (!payload) return {};
  const data = payload.structuredRecord?.data;
  return data && typeof data === 'object' && !Array.isArray(data)
    ? { ...data }
    : {};
}

export function legacyExtractedObject(extracted: unknown): Record<string, unknown> {
  if (extracted && typeof extracted === 'object' && !Array.isArray(extracted)) {
    return extracted as Record<string, unknown>;
  }
  return {};
}

export function legacyOrPayloadExtracted(extracted: unknown): Record<string, unknown> {
  const payload = loadDraftPayload(extracted);
  if (payload) return flattenStructuredData(payload);
  return legacyExtractedObject(extracted);
}

export function resolveDraftWorkflowStatus(input: {
  messageStatus: InboxMessageStatus;
  draftStatus: DraftStatus;
  payload: DraftStoredPayload | null;
  clarificationQuestions: string[];
}): ReviewWorkflowStatus {
  return computeReviewWorkflowStatus({
    processingStatus: input.messageStatus,
    draftStatus: input.draftStatus,
    needsClarification: input.payload?.needsClarification,
    staffClarificationRequested: input.payload?.staffClarificationRequested,
    clarificationQuestions: input.clarificationQuestions,
  });
}

export function mergePayloadUpdate(
  current: unknown,
  update: { structuredRecord: DraftStoredPayload['structuredRecord'] },
): DraftStoredPayload {
  const existing = loadDraftPayload(current);
  const base: DraftStoredPayload =
    existing ??
    ({
      recordType: update.structuredRecord.recordType,
      structuredRecord: update.structuredRecord,
      evidence: [],
      conflictingFields: [],
      toolCallsSummary: [],
      businessLookups: [],
      reviewStatus: 'PENDING_REVIEW',
    } as DraftStoredPayload);

  return {
    ...base,
    recordType: update.structuredRecord.recordType,
    structuredRecord: update.structuredRecord,
    reviewStatus: 'PENDING_REVIEW',
  };
}

export function inferRecordType(payload: DraftStoredPayload | null, extracted: unknown): RecordType {
  if (payload?.recordType) return payload.recordType;
  const legacy = legacyExtractedObject(extracted);
  if (legacy.plotCode && legacy.amount != null) return 'PaymentRecord';
  return 'PaymentRecord';
}

/** Build a validation-ready payload from modern envelope or legacy seed JSON. */
export function normalizeDraftForApproval(extracted: unknown): DraftStoredPayload | null {
  const payload = loadDraftPayload(extracted);
  if (payload) return payload;

  const legacy = legacyExtractedObject(extracted);
  if (legacy.plotCode && legacy.amount != null) {
    return {
      recordType: 'PaymentRecord',
      structuredRecord: {
        recordType: 'PaymentRecord',
        data: {
          plotCode: String(legacy.plotCode),
          reportedPayment: {
            amount: Number(legacy.amount),
            currency: 'PKR',
          },
          paymentConfidence: 'reported_only',
          corrections: [],
        },
      },
      evidence: [],
      conflictingFields: [],
      toolCallsSummary: [],
      businessLookups: [],
      reviewStatus: 'PENDING_REVIEW',
    };
  }
  return null;
}