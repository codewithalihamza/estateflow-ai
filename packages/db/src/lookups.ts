import { InstallmentStatus, Prisma } from '@prisma/client';

import { prisma } from './client.js';

export type PlotLookupResult = {
  found: boolean;
  plot?: {
    id: string;
    code: string;
    sizeMarla: string;
    owner: { id: string; fullName: string; phone: string | null } | null;
    customer: { id: string; fullName: string; phone: string | null } | null;
    dealer: { id: string; name: string; phone: string | null } | null;
  };
};

export type OwnerLookupResult = {
  found: boolean;
  owner?: {
    id: string;
    fullName: string;
    phone: string | null;
    plots: { id: string; code: string }[];
  };
};

export type DealerLookupResult = {
  found: boolean;
  dealer?: {
    id: string;
    name: string;
    phone: string | null;
    agency: string | null;
    plots: { id: string; code: string }[];
  };
};

export type DuesLookupResult = {
  found: boolean;
  plotCode?: string;
  outstandingTotal: string;
  installments: {
    id: string;
    sequenceNo: number;
    dueDate: string;
    amount: string;
    status: InstallmentStatus;
  }[];
};

function decimalToString(value: Prisma.Decimal): string {
  return value.toFixed(2);
}

export async function lookupPlotByCode(plotCode: string): Promise<PlotLookupResult> {
  const plot = await prisma.plot.findUnique({
    where: { code: plotCode },
    include: {
      owner: { select: { id: true, fullName: true, phone: true } },
      customer: { select: { id: true, fullName: true, phone: true } },
      dealer: { select: { id: true, name: true, phone: true } },
    },
  });

  if (!plot) {
    return { found: false };
  }

  return {
    found: true,
    plot: {
      id: plot.id,
      code: plot.code,
      sizeMarla: decimalToString(plot.sizeMarla),
      owner: plot.owner,
      customer: plot.customer,
      dealer: plot.dealer,
    },
  };
}

export async function lookupOwnerById(ownerId: string): Promise<OwnerLookupResult> {
  const owner = await prisma.owner.findUnique({
    where: { id: ownerId },
    include: { plots: { select: { id: true, code: true } } },
  });

  if (!owner) {
    return { found: false };
  }

  return {
    found: true,
    owner: {
      id: owner.id,
      fullName: owner.fullName,
      phone: owner.phone,
      plots: owner.plots,
    },
  };
}

export async function lookupDealerById(dealerId: string): Promise<DealerLookupResult> {
  const dealer = await prisma.dealer.findUnique({
    where: { id: dealerId },
    include: { plots: { select: { id: true, code: true } } },
  });

  if (!dealer) {
    return { found: false };
  }

  return {
    found: true,
    dealer: {
      id: dealer.id,
      name: dealer.name,
      phone: dealer.phone,
      agency: dealer.agency,
      plots: dealer.plots,
    },
  };
}

/** Outstanding dues = installments in pending or overdue status for a plot. */
export async function lookupDuesByPlotCode(plotCode: string): Promise<DuesLookupResult> {
  const plot = await prisma.plot.findUnique({
    where: { code: plotCode },
    select: { id: true, code: true },
  });

  if (!plot) {
    return { found: false, outstandingTotal: '0.00', installments: [] };
  }

  const installments = await prisma.installment.findMany({
    where: {
      plotId: plot.id,
      status: { in: [InstallmentStatus.pending, InstallmentStatus.overdue] },
    },
    orderBy: { sequenceNo: 'asc' },
  });

  const outstandingTotal = installments.reduce(
    (sum, row) => sum.add(row.amount),
    new Prisma.Decimal(0),
  );

  return {
    found: true,
    plotCode: plot.code,
    outstandingTotal: decimalToString(outstandingTotal),
    installments: installments.map((row) => ({
      id: row.id,
      sequenceNo: row.sequenceNo,
      dueDate: row.dueDate.toISOString().slice(0, 10),
      amount: decimalToString(row.amount),
      status: row.status,
    })),
  };
}