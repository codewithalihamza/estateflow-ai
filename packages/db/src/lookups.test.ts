import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prisma } from './client.js';
import {
  lookupDealerById,
  lookupDuesByPlotCode,
  lookupOwnerById,
  lookupPlotByCode,
} from './lookups.js';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('business lookups (integration)', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('finds plot A-118 with Usman Tariq and 5 marla', async () => {
    const result = await lookupPlotByCode('A-118');
    expect(result.found).toBe(true);
    expect(result.plot?.code).toBe('A-118');
    expect(result.plot?.sizeMarla).toBe('5.00');
    expect(result.plot?.owner?.fullName).toBe('Usman Tariq');
    expect(result.plot?.dealer?.name).toBe('Capital Associates');
  });

  it('finds plot A-133 for complaints workflow', async () => {
    const result = await lookupPlotByCode('A-133');
    expect(result.found).toBe(true);
    expect(result.plot?.customer?.fullName).toBe('Imran Hussain');
  });

  it('finds owner Zubair Ahmed with plot B-117', async () => {
    const plot = await lookupPlotByCode('B-117');
    expect(plot.found).toBe(true);
    const ownerId = plot.plot?.owner?.id;
    expect(ownerId).toBeTruthy();

    const owner = await lookupOwnerById(ownerId!);
    expect(owner.found).toBe(true);
    expect(owner.owner?.fullName).toBe('Zubair Ahmed');
    expect(owner.owner?.plots.some((p) => p.code === 'B-117')).toBe(true);
  });

  it('finds dealer linked to B-117', async () => {
    const plot = await lookupPlotByCode('B-117');
    const dealerId = plot.plot?.dealer?.id;
    expect(dealerId).toBeTruthy();

    const dealer = await lookupDealerById(dealerId!);
    expect(dealer.found).toBe(true);
    expect(dealer.dealer?.name).toBe('Skyline Estates');
  });

  it('returns three outstanding installments for B-117', async () => {
    const dues = await lookupDuesByPlotCode('B-117');
    expect(dues.found).toBe(true);
    expect(dues.installments).toHaveLength(3);
    expect(dues.outstandingTotal).toBe('450000.00');
    expect(dues.installments.map((i) => i.sequenceNo)).toEqual([3, 4, 5]);
  });
});