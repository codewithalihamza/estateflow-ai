import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prisma } from '@estateflow/db';

import { InboxProcessorService } from './inbox.processor';
import { InboxService } from './inbox.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('InboxService (integration)', () => {
  const service = new InboxService(new InboxProcessorService());

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('lists seeded inbox messages from Supabase', async () => {
    const list = await service.listInbox({});
    expect(list.items.length).toBeGreaterThan(0);
    expect(list.items.some((item) => item.rawPreview?.includes('B-117'))).toBe(true);
  });

  it('creates a text message and draft pipeline', async () => {
    const detail = await service.createTextMessage({
      channel: 'bank_sms',
      text: 'Payment PKR 50,000 for plot A-118 installment',
    });
    expect(detail.rawText).toContain('A-118');
    expect(detail.processingStatus).toBe('draft_ready');
    expect(detail.draft?.status).toBe('pending_approval');
  });
});