import type { InboxMessageStatus } from '@prisma/client';

/** Messages left in `processing` longer than this are treated as failed and re-run. */
export const STALE_INBOX_PROCESSING_MS = 45_000;

export function inboxNeedsExtraction(
  input: {
    status: InboxMessageStatus;
    hasDraft: boolean;
    updatedAt: Date;
  },
  options?: { now?: Date },
): boolean {
  const nowMs = (options?.now ?? new Date()).getTime();
  if (input.hasDraft) return false;
  if (input.status === 'archived') return false;
  if (input.status === 'draft_ready') return true;
  if (input.status === 'received') return true;
  if (input.status === 'processing') {
    return nowMs - input.updatedAt.getTime() >= STALE_INBOX_PROCESSING_MS;
  }
  return false;
}