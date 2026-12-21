import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prisma } from '@estateflow/db';

import { ASSIGNMENT_EVAL_MESSAGES } from './eval/one-inbox-eval-dataset.fixtures';
import { runAssignmentLookups } from './agent-lookup-orchestrator';
import { BusinessToolsService } from './business-tools.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('BusinessToolsService (read-only Supabase lookups)', () => {
  const service = new BusinessToolsService();

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns NOT_FOUND for unknown plot code', async () => {
    const result = await service.execute('get_plot_details', { plotCode: 'Z-999' });
    expect(result.status).toBe('NOT_FOUND');
  });

  it('validates tool arguments with Zod', async () => {
    const result = await service.execute('get_owner', { ownerId: 'not-a-uuid' });
    expect(result.status).toBe('VALIDATION_ERROR');
  });

  it('search_plot and get_plot_details return seeded A-118', async () => {
    const search = await service.execute('search_plot', { query: 'A-118' });
    expect(search.status).toBe('OK');

    const details = await service.execute('get_plot_details', { plotCode: 'A-118' });
    expect(details.status).toBe('OK');
    if (details.status === 'OK') {
      const plot = details.data as { code: string; owner: { fullName: string } };
      expect(plot.code).toBe('A-118');
      expect(plot.owner.fullName).toBe('Usman Tariq');
    }
  });

  it('get_owner returns Usman Tariq for seeded owner id from A-118', async () => {
    const plot = await service.execute('get_plot_details', { plotCode: 'A-118' });
    expect(plot.status).toBe('OK');
    if (plot.status !== 'OK') return;

    const ownerId = (plot.data as { owner: { id: string } }).owner.id;
    const owner = await service.execute('get_owner', { ownerId });
    expect(owner.status).toBe('OK');
    if (owner.status === 'OK') {
      expect((owner.data as { fullName: string }).fullName).toBe('Usman Tariq');
    }
  });

  it('search_dealer returns Capital Associates for seeded A-118 dealer', async () => {
    const dealers = await service.execute('search_dealer', { query: 'Capital' });
    expect(dealers.status).toBe('OK');
    if (dealers.status === 'OK') {
      const names = (dealers.data as { dealers: { name: string }[] }).dealers.map((d) => d.name);
      expect(names).toContain('Capital Associates');
    }
  });

  it('get_installment_dues returns three outstanding rows for B-117', async () => {
    const dues = await service.execute('get_installment_dues', { plotCode: 'B-117' });
    expect(dues.status).toBe('OK');
    if (dues.status === 'OK') {
      const data = dues.data as { outstandingTotal: string; installments: unknown[] };
      expect(data.installments).toHaveLength(3);
      expect(data.outstandingTotal).toBe('450000.00');
    }
  });

  it('get_payment_history returns seeded payments for B-117', async () => {
    const history = await service.execute('get_payment_history', { plotCode: 'B-117' });
    expect(history.status).toBe('OK');
    if (history.status === 'OK') {
      const data = history.data as { payments: unknown[] };
      expect(data.payments.length).toBeGreaterThanOrEqual(2);
    }
  });

  it.each(ASSIGNMENT_EVAL_MESSAGES)(
    'assignment lookup orchestration for $id uses real tools',
    async (fixture) => {
      const plotMatch = fixture.text.match(/\b([A-Z]-\d{2,3})\b/i);
      const plotCode = plotMatch?.[1]?.toUpperCase();
      const includeDues =
        fixture.expectedRecordType === 'RecoveryCase' ||
        fixture.expectedRecordType === 'PaymentRecord';

      const ctx = await runAssignmentLookups(service, plotCode, {
        includeDues,
        includePaymentHistory: fixture.expectedRecordType === 'PaymentRecord',
      });

      if (fixture.expectToolCalls?.length) {
        for (const tool of fixture.expectToolCalls) {
          expect(ctx.toolCallsSummary).toContain(tool);
        }
      }
      if (fixture.expectOwnerFromLookup) {
        expect(ctx.ownerName).toBe(fixture.expectOwnerFromLookup);
      }
      if (fixture.expectOutstandingCount != null) {
        expect(ctx.outstandingInstallmentCount).toBe(fixture.expectOutstandingCount);
      }
    },
  );
});