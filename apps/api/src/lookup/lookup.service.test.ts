import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prisma } from '@estateflow/db';

import { LookupService } from './lookup.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('LookupService (integration)', () => {
  const service = new LookupService();

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it(
    'queries plot, owner, dealer and dues for seeded B-117',
    async () => {
      const plot = await service.getPlot('B-117');
      expect(plot?.owner?.fullName).toBe('Zubair Ahmed');
      expect(plot?.dealer?.id).toBeTruthy();

      const owner = await service.getOwner(plot!.owner!.id);
      expect(owner?.plots.some((p) => p.code === 'B-117')).toBe(true);

      const dealer = await service.getDealer(plot!.dealer!.id);
      expect(dealer?.name).toBe('Skyline Estates');

      const dues = await service.getDues('B-117');
      expect(dues.installments).toHaveLength(3);
      expect(dues.outstandingTotal).toBe('450000.00');
    },
    30_000,
  );
});