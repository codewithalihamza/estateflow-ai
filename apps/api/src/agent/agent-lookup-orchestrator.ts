import type { BusinessToolResponse } from '@estateflow/contracts';

import { BusinessToolsService } from './business-tools.service';

export type PlotLookupContext = {
  toolCallsSummary: string[];
  businessLookups: { tool: string; status: string; summary: Record<string, unknown> }[];
  plotCode?: string;
  sizeMarla?: string;
  ownerId?: string;
  ownerName?: string;
  dealerId?: string;
  dealerName?: string;
  customerName?: string;
  outstandingInstallmentCount?: number;
  outstandingTotal?: number;
  recentPaymentCount?: number;
};

/**
 * Runs read-only tools before draft synthesis. Uses only database tool responses —
 * never invents business records.
 */
export async function runAssignmentLookups(
  tools: BusinessToolsService,
  plotCode: string | undefined,
  options: { includeDues: boolean; includePaymentHistory: boolean },
): Promise<PlotLookupContext> {
  const ctx: PlotLookupContext = { toolCallsSummary: [], businessLookups: [] };
  if (!plotCode) return ctx;

  await callTool(tools, 'search_plot', { query: plotCode, limit: 5 }, ctx);
  const details = await callTool(tools, 'get_plot_details', { plotCode }, ctx);
  if (details.status !== 'OK') return ctx;

  const plot = details.data as {
    code: string;
    sizeMarla: string;
    owner: { id: string; fullName: string } | null;
    customer: { id: string; fullName: string } | null;
    dealer: { id: string; name: string } | null;
  };

  ctx.plotCode = plot.code;
  ctx.sizeMarla = plot.sizeMarla;
  if (plot.owner) {
    ctx.ownerId = plot.owner.id;
    const owner = await callTool(tools, 'get_owner', { ownerId: plot.owner.id }, ctx);
    if (owner.status === 'OK') {
      const ownerData = owner.data as { fullName: string };
      ctx.ownerName = ownerData.fullName;
    } else {
      ctx.ownerName = plot.owner.fullName;
    }
  }
  if (plot.customer) {
    ctx.customerName = plot.customer.fullName;
  }
  if (plot.dealer) {
    ctx.dealerId = plot.dealer.id;
    ctx.dealerName = plot.dealer.name;
    await callTool(tools, 'search_dealer', { query: plot.dealer.name, limit: 3 }, ctx);
  }

  if (options.includeDues) {
    const dues = await callTool(tools, 'get_installment_dues', { plotCode }, ctx);
    if (dues.status === 'OK') {
      const data = dues.data as {
        outstandingTotal: string;
        installments: unknown[];
      };
      ctx.outstandingTotal = Number(data.outstandingTotal);
      ctx.outstandingInstallmentCount = data.installments.length;
    }
  }

  if (options.includePaymentHistory) {
    const history = await callTool(tools, 'get_payment_history', { plotCode }, ctx);
    if (history.status === 'OK') {
      const data = history.data as { payments: unknown[] };
      ctx.recentPaymentCount = data.payments.length;
    }
  }

  return ctx;
}

async function callTool(
  tools: BusinessToolsService,
  name: Parameters<BusinessToolsService['execute']>[0],
  args: Record<string, unknown>,
  ctx: PlotLookupContext,
): Promise<BusinessToolResponse> {
  const response = await tools.execute(name, args);
  ctx.toolCallsSummary.push(name);
  ctx.businessLookups.push({
    tool: name,
    status: response.status,
    summary: summarizeToolResponse(response),
  });
  return response;
}

function summarizeToolResponse(response: BusinessToolResponse): Record<string, unknown> {
  if (response.status !== 'OK') {
    return {
      message: response.message,
      issues: 'issues' in response ? response.issues : [],
    };
  }
  return typeof response.data === 'object' && response.data !== null
    ? (response.data as Record<string, unknown>)
    : { data: response.data };
}