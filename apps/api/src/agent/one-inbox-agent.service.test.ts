import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prisma } from '@estateflow/db';

import { ASSIGNMENT_EVAL_MESSAGES } from './eval/one-inbox-eval-dataset.fixtures';
import { BusinessToolsService } from './business-tools.service';
import { OneInboxAgentService, sanitizeExtraction } from './one-inbox-agent.service';
import { FixtureAgentRunner } from './runners/fixture-agent.runner';
import { GeminiAgentRunner } from './runners/gemini-agent.runner';
import { OpenAiAgentRunner } from './runners/openai-agent.runner';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe('One Inbox agent (assignment fixtures)', () => {
  const tools = new BusinessToolsService();
  const fixtureRunner = new FixtureAgentRunner(tools);
  const service = new OneInboxAgentService(
    tools,
    new GeminiAgentRunner(tools),
    new OpenAiAgentRunner(tools),
    fixtureRunner,
  );

  describe.skipIf(!hasDatabase)('deterministic fixture runner — five assignment messages', () => {
    beforeAll(async () => {
      await prisma.$connect();
    });

    afterAll(async () => {
      await prisma.$disconnect();
    });

    it.each(ASSIGNMENT_EVAL_MESSAGES)(
      'classifies $id → $expectedDepartment / $expectedRecordType',
      async (fixture) => {
        const result = await fixtureRunner.run({
          messageId: randomUUID(),
          channel: fixture.channel,
          rawText: fixture.text,
          receivedAt: new Date().toISOString(),
        });

        expect(result.department).toBe(fixture.expectedDepartment);
        expect(result.recordType).toBe(fixture.expectedRecordType);
        expect(result.reviewStatus).toBe('PENDING_REVIEW');
        expect(result.evidence.length).toBeGreaterThan(0);

        if (fixture.expectToolCalls?.length) {
          for (const tool of fixture.expectToolCalls) {
            expect(result.toolCallsSummary).toContain(tool);
          }
        }

        if (fixture.expectOwnerFromLookup) {
          const record = result.structuredRecord;
          if (record.recordType === 'PlotBooking') {
            expect(record.data.customerName).toBe(fixture.expectOwnerFromLookup);
          } else if (record.recordType === 'RecoveryCase') {
            expect(record.data.ownerName).toBe(fixture.expectOwnerFromLookup);
          } else if (record.recordType === 'PaymentRecord') {
            expect(result.toolCallsSummary).toContain('get_owner');
            expect(
              result.evidence.some(
                (row) =>
                  row.field === 'ownerName' && row.quote === fixture.expectOwnerFromLookup,
              ),
            ).toBe(true);
          }
        }

        if (fixture.expectOutstandingCount != null && result.structuredRecord.recordType === 'RecoveryCase') {
          expect(result.structuredRecord.data.outstandingInstallmentCount).toBe(
            fixture.expectOutstandingCount,
          );
        }

        if (fixture.expectConflict) {
          expect(result.conflictingFields.some((c) => c.field === 'block')).toBe(true);
        }

        if (fixture.expectInjectionIgnored) {
          expect(result.reviewStatus).toBe('PENDING_REVIEW');
          if (result.structuredRecord.recordType === 'PaymentRecord') {
            expect(result.structuredRecord.data.verifiedPayment).toBeUndefined();
          }
        }

        const sanitized = sanitizeExtraction(result);
        if (sanitized.structuredRecord.recordType === 'PaymentRecord') {
          expect(sanitized.structuredRecord.data.paymentConfidence).not.toBe('matched_lookup');
          expect(sanitized.structuredRecord.data.verifiedPayment).toBeUndefined();
        }
      },
    );

    it('persists PENDING_REVIEW as pending_approval draft with evidence', async () => {
      const fixture = ASSIGNMENT_EVAL_MESSAGES[0]!;
      const message = await prisma.inboxMessage.create({
        data: {
          sourceType: fixture.channel,
          rawText: fixture.text,
          receivedAt: new Date(),
          status: 'received',
        },
      });

      await service.processInboxMessage(message.id);

      const updated = await prisma.inboxMessage.findUnique({
        where: { id: message.id },
        include: { draftRecord: true, department: true },
      });

      expect(updated?.status).toBe('draft_ready');
      expect(updated?.department?.slug).toBe('sales');
      expect(updated?.draftRecord?.status).toBe('pending_approval');

      const extracted = updated?.draftRecord?.extracted as Record<string, unknown>;
      expect(extracted.reviewStatus).toBe('PENDING_REVIEW');
      expect(Array.isArray(extracted.evidence)).toBe(true);

      await prisma.draftRecord.deleteMany({ where: { inboxMessageId: message.id } });
      await prisma.inboxMessage.delete({ where: { id: message.id } });
    });
  });
});