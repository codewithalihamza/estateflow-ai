import { describe, expect, it } from 'vitest';

import { STALE_INBOX_PROCESSING_MS, inboxNeedsExtraction } from './inbox-extraction-state';

describe('inboxNeedsExtraction', () => {
  const now = new Date('2026-01-01T12:00:00.000Z');

  it('skips when a draft exists', () => {
    expect(
      inboxNeedsExtraction({ status: 'processing', hasDraft: true, updatedAt: now }),
    ).toBe(false);
  });

  it('runs for received without draft', () => {
    expect(
      inboxNeedsExtraction({ status: 'received', hasDraft: false, updatedAt: now }),
    ).toBe(true);
  });

  it('runs for draft_ready without draft (inconsistent)', () => {
    expect(
      inboxNeedsExtraction({ status: 'draft_ready', hasDraft: false, updatedAt: now }),
    ).toBe(true);
  });

  it('defers fresh processing rows', () => {
    const fresh = new Date(now.getTime() - STALE_INBOX_PROCESSING_MS + 1000);
    expect(
      inboxNeedsExtraction(
        { status: 'processing', hasDraft: false, updatedAt: fresh },
        { now },
      ),
    ).toBe(false);
  });

  it('re-runs stale processing rows', () => {
    const stale = new Date(now.getTime() - STALE_INBOX_PROCESSING_MS - 1000);
    expect(
      inboxNeedsExtraction(
        { status: 'processing', hasDraft: false, updatedAt: stale },
        { now },
      ),
    ).toBe(true);
  });
});