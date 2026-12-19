import type { Attachment, Department, InboundMessage, InboxMessageDetail } from '@estateflow/contracts';
import { DepartmentSchema } from '@estateflow/contracts';
import type { DraftRecord, InboxMessage, InboxMessageStatus, InboundSourceType } from '@prisma/client';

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
    storagePath: string;
  }[];
};

export function mapAttachment(
  row: MessageWithRelations['attachments'][number],
  apiPublicUrl: string,
): Attachment {
  const fileName = row.storagePath.split(/[/\\]/).pop() ?? row.id;
  return {
    id: row.id,
    kind: row.kind,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    downloadUrl: `${apiPublicUrl}/files/${encodeURIComponent(fileName)}`,
  };
}

function mergeDraftExtracted(value: unknown): Record<string, unknown> {
  const base =
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const structured = base.structuredRecord;
  if (
    structured &&
    typeof structured === 'object' &&
    !Array.isArray(structured) &&
    'data' in structured
  ) {
    return {
      ...base,
      ...(structured as { data?: Record<string, unknown> }).data,
    };
  }
  return base;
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

  return {
    ...list,
    rawText: row.rawText,
    attachments: row.attachments.map((a) => mapAttachment(a, apiPublicUrl)),
    draft: row.draftRecord
      ? {
          id: row.draftRecord.id,
          department: draftDept ?? 'finance',
          summary: preview(row.rawText, 240),
          extracted: mergeDraftExtracted(row.draftRecord.extracted),
          extractionConfidence: row.draftRecord.extractionConfidence,
          missingFields: Array.isArray(row.draftRecord.missingFields)
            ? (row.draftRecord.missingFields as string[])
            : [],
          clarificationQuestions: Array.isArray(row.draftRecord.clarificationQuestions)
            ? (row.draftRecord.clarificationQuestions as string[])
            : [],
          status: row.draftRecord.status,
          createdAt: row.draftRecord.createdAt.toISOString(),
        }
      : undefined,
  };
}