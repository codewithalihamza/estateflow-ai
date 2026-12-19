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
export type PlotSearchResult = {
  found: boolean;
  plots: { id: string; code: string; sizeMarla: string }[];
};

export type DealerSearchResult = {
  found: boolean;
  dealers: { id: string; name: string; phone: string | null; agency: string | null }[];
};

export type PaymentHistoryResult = {
  found: boolean;
  plotCode?: string;
  payments: {
    id: string;
    amount: string;
    paidAt: string;
    reference: string | null;
    installmentSequenceNo: number | null;
  }[];
};

export async function searchPlotsByQuery(query: string, limit = 5): Promise<PlotSearchResult> {
  const plots = await prisma.plot.findMany({
    where: {
      code: { contains: query, mode: 'insensitive' },
    },
    select: { id: true, code: true, sizeMarla: true },
    orderBy: { code: 'asc' },
    take: limit,
  });

  if (!plots.length) {
    return { found: false, plots: [] };
  }

  return {
    found: true,
    plots: plots.map((p) => ({
      id: p.id,
      code: p.code,
      sizeMarla: decimalToString(p.sizeMarla),
    })),
  };
}

export async function searchDealersByQuery(query: string, limit = 5): Promise<DealerSearchResult> {
  const dealers = await prisma.dealer.findMany({
    where: {
      OR: [
        { name: { contains: query, mode: 'insensitive' } },
        { agency: { contains: query, mode: 'insensitive' } },
      ],
    },
    select: { id: true, name: true, phone: true, agency: true },
    orderBy: { name: 'asc' },
    take: limit,
  });

  if (!dealers.length) {
    return { found: false, dealers: [] };
  }

  return { found: true, dealers };
}

export async function lookupPaymentHistoryByPlotCode(
  plotCode: string,
): Promise<PaymentHistoryResult> {
  const plot = await prisma.plot.findUnique({
    where: { code: plotCode },
    select: { id: true, code: true },
  });

  if (!plot) {
    return { found: false, payments: [] };
  }

  const payments = await prisma.payment.findMany({
    where: { plotId: plot.id },
    include: { installment: { select: { sequenceNo: true } } },
    orderBy: { paidAt: 'desc' },
    take: 20,
  });

  return {
    found: true,
    plotCode: plot.code,
    payments: payments.map((p) => ({
      id: p.id,
      amount: decimalToString(p.amount),
      paidAt: p.paidAt.toISOString(),
      reference: p.reference,
      installmentSequenceNo: p.installment?.sequenceNo ?? null,
    })),
  };
}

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