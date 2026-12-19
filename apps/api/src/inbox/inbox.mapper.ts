import type { Attachment, Department, InboundMessage, InboxMessageDetail } from '@estateflow/contracts';
import { DepartmentSchema } from '@estateflow/contracts';
import type { DraftRecord, InboxMessage, InboxMessageStatus, InboundSourceType } from '@prisma/client';

import {
  flattenStructuredData,
  inferRecordType,
  legacyOrPayloadExtracted,
  loadDraftPayload,
  resolveDraftWorkflowStatus,
} from './draft-payload';

const preview = (text: string, max = 160) =>
  text.length <= max ? text : `${text.slice(0, max)}…`;

export function mapSourceToChannel(source: InboundSourceType): InboundMessage['channel'] {
  return source;
}

export function mapProcessingStatus(
  status: InboxMessageStatus,
): InboundMessage['processingStatus'] {
  return status;
}

export function parseDepartmentSlug(slug: string | undefined | null): Department | undefined {
  if (!slug) return undefined;
  const parsed = DepartmentSchema.safeParse(slug);
  return parsed.success ? parsed.data : undefined;
}

type MessageWithRelations = InboxMessage & {
  department: { slug: string } | null;
  draftRecord:
    | (DraftRecord & {
        department: { slug: string };
      })
    | null;
  attachments: {
    id: string;
    kind: 'image' | 'audio' | 'document';
    mimeType: string | null;
    sizeBytes: number | null;
    storageBucket?: string | null;
    storagePath: string;
    derivedText?: string | null;
    ingestionMeta?: unknown;
  }[];
};

export function mapAttachmentBase(
  row: MessageWithRelations['attachments'][number],
  apiPublicUrl: string,
): Omit<Attachment, 'downloadUrl'> & { downloadUrl: string } {
  const fileName = row.storagePath.split(/[/\\]/).pop() ?? row.id;
  return {
    id: row.id,
    kind: row.kind,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    downloadUrl: `${apiPublicUrl}/files/${encodeURIComponent(fileName)}`,
  };
}

export function mapAttachment(
  row: MessageWithRelations['attachments'][number],
  apiPublicUrl: string,
): Attachment {
  return mapAttachmentBase(row, apiPublicUrl);
}

function buildClassification(
  row: MessageWithRelations,
  department?: Department,
): InboundMessage['classification'] {
  if (!department) return undefined;
  const confidence =
    row.classificationConfidence ??
    row.draftRecord?.extractionConfidence ??
    0.5;
  return { department, confidence };
}

export function mapInboundListItem(row: MessageWithRelations): InboundMessage {
  const department =
    parseDepartmentSlug(row.department?.slug) ??
    parseDepartmentSlug(row.draftRecord?.department.slug);

  return {
    id: row.id,
    channel: mapSourceToChannel(row.sourceType),
    receivedAt: row.receivedAt.toISOString(),
    rawPreview: preview(row.rawText),
    processingStatus: mapProcessingStatus(row.status),
    draftStatus: row.draftRecord?.status,
    classification: buildClassification(row, department),
  };
}

export function mapInboxDetail(
  row: MessageWithRelations,
  apiPublicUrl: string,
): InboxMessageDetail {
  const list = mapInboundListItem(row);
  const draftDept = parseDepartmentSlug(row.draftRecord?.department.slug);

  const clarificationQuestions = row.draftRecord
    ? Array.isArray(row.draftRecord.clarificationQuestions)
      ? (row.draftRecord.clarificationQuestions as string[])
      : []
    : [];

  const payload = row.draftRecord ? loadDraftPayload(row.draftRecord.extracted) : null;

  return {
    ...list,
    rawText: row.rawText,
    attachments: row.attachments.map((a) => mapAttachment(a, apiPublicUrl)),
    draft: row.draftRecord
      ? {
          id: row.draftRecord.id,
          department: draftDept ?? 'finance',
          recordType: inferRecordType(payload, row.draftRecord.extracted),
          summary: preview(row.rawText, 240),
          extracted: legacyOrPayloadExtracted(row.draftRecord.extracted),
          structuredRecord: (payload?.structuredRecord ?? {
            recordType: inferRecordType(payload, row.draftRecord.extracted),
            data: flattenStructuredData(payload) || legacyOrPayloadExtracted(row.draftRecord.extracted),
          }) as Record<string, unknown>,
          extractionConfidence: row.draftRecord.extractionConfidence,
          missingFields: Array.isArray(row.draftRecord.missingFields)
            ? (row.draftRecord.missingFields as string[])
            : [],
          conflictingFields: payload?.conflictingFields ?? [],
          evidence: payload?.evidence ?? [],
          businessLookups: payload?.businessLookups ?? [],
          toolCallsSummary: payload?.toolCallsSummary ?? [],
          clarificationQuestions,
          workflowStatus: resolveDraftWorkflowStatus({
            messageStatus: row.status,
            draftStatus: row.draftRecord.status,
            payload,
            clarificationQuestions,
          }),
          status: row.draftRecord.status,
          createdAt: row.draftRecord.createdAt.toISOString(),
        }
      : undefined,
  };
}

/** @deprecated use legacyOrPayloadExtracted from draft-payload */
export function mergeDraftExtracted(value: unknown): Record<string, unknown> {
  return legacyOrPayloadExtracted(value);
}