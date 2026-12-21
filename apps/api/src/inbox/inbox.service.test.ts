import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prisma } from '@estateflow/db';

import { BusinessToolsService } from '../agent/business-tools.service';
import { OneInboxAgentService } from '../agent/one-inbox-agent.service';
import { FixtureAgentRunner } from '../agent/runners/fixture-agent.runner';
import { GeminiAgentRunner } from '../agent/runners/gemini-agent.runner';
import { OpenAiAgentRunner } from '../agent/runners/openai-agent.runner';
import { StaffContextService } from '../auth/staff-context.service';
import { MediaIngestionService } from './media/media-ingestion.service';
import { InboxStorageService } from '../storage/inbox-storage.service';
import { DraftApprovalService } from './draft-approval.service';
import { InboxProcessorService } from './inbox.processor';
import { InboxService } from './inbox.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('InboxService (integration)', () => {
  const tools = new BusinessToolsService();
  const agent = new OneInboxAgentService(
    tools,
    new GeminiAgentRunner(tools),
    new OpenAiAgentRunner(tools),
    new FixtureAgentRunner(tools),
  );
  const storage = new InboxStorageService();
  const media = new MediaIngestionService(storage);
  const service = new InboxService(
    new InboxProcessorService(media, agent),
    new StaffContextService(),
    new DraftApprovalService(),
    storage,
  );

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