import {
  AgentExtractionResultSchema,
  type AgentDepartmentCode,
  type AgentExtractionResult,
  type NormalizedInboundMessage,
  type RecordType,
} from '@estateflow/contracts';
import { Injectable } from '@nestjs/common';

import { runAssignmentLookups } from './agent-lookup-orchestrator';
import { BusinessToolsService } from './business-tools.service';

@Injectable()
export class FixtureAgentRunner {
  constructor(private readonly tools: BusinessToolsService) {}

  async run(message: NormalizedInboundMessage): Promise<AgentExtractionResult> {
    const text = message.rawText;
    const plotMatch = text.match(/\b([A-Z]-\d{2,3})\b/i);
    const plotCode = plotMatch?.[1]?.toUpperCase();

    const { department, recordType } = classify(text);
    const lookupCtx = await runAssignmentLookups(this.tools, plotCode, {
      includeDues: recordType === 'RecoveryCase' || recordType === 'PaymentRecord',
      includePaymentHistory: recordType === 'PaymentRecord',
    });

    const amountMatch = text.match(/(?:pkr|rs\.?|rupay)?\s*([\d,]+)/i);
    const amount = amountMatch?.[1] ? Number(amountMatch[1].replace(/,/g, '')) : undefined;

    const blockC = /block\s+c/i.test(text);
    const blockD = /block\s+d/i.test(text);
    const corrections =
      blockC && blockD
        ? [
            {
              field: 'block',
              priorValue: 'C',
              correctedValue: 'D',
              evidenceQuote: text.match(/block\s+d/i)?.[0] ?? 'Block D',
            },
          ]
        : [];

    const conflictingFields =
      blockC && blockD
        ? [
            {
              field: 'block',
              values: ['C', 'D'],
              evidence: [
                text.match(/block\s+c/i)?.[0] ?? 'Block C',
                text.match(/block\s+d/i)?.[0] ?? 'Block D',
              ],
            },
          ]
        : [];

    const missingFields: string[] = [];
    if (recordType === 'PaymentRecord' && !amount) missingFields.push('reportedPayment.amount');
    if ((recordType === 'PlotBooking' || recordType === 'PaymentRecord') && !plotCode) {
      missingFields.push('plotCode');
    }
    if (plotCode && lookupCtx.plotCode === undefined) {
      missingFields.push('plotCode_lookup');
    }

    const followUpQuestion =
      missingFields.length > 0
        ? `Please confirm ${missingFields.join(', ')} for this message.`
        : recordType === 'PaymentRecord' && amount && !text.match(/installment\s*\d+/i)
          ? 'Which installment number does this payment apply to?'
          : undefined;

    const structuredRecord = buildRecord(recordType, {
      plotCode: lookupCtx.plotCode ?? plotCode,
      sizeMarla: lookupCtx.sizeMarla ? Number(lookupCtx.sizeMarla) : undefined,
      amount,
      block: blockD ? 'D' : blockC ? 'C' : undefined,
      corrections,
      ownerName: lookupCtx.ownerName,
      outstandingCount: lookupCtx.outstandingInstallmentCount,
      outstandingTotal: lookupCtx.outstandingTotal,
      customerName: lookupCtx.customerName,
      dealerName: lookupCtx.dealerName,
    });

    const result = AgentExtractionResultSchema.parse({
      department,
      recordType,
      confidence: lookupCtx.plotCode ? 0.9 : 0.75,
      needsClarification: Boolean(followUpQuestion) || missingFields.length > 0,
      followUpQuestion,
      missingFields,
      conflictingFields,
      evidence: [
        { field: 'rawText', quote: text.slice(0, 240) },
        ...(plotCode ? [{ field: 'plotCode', quote: plotCode }] : []),
        ...(lookupCtx.ownerName
          ? [{ field: 'ownerName', quote: lookupCtx.ownerName, source: 'get_owner' }]
          : []),
      ].map((row) =>
        'source' in row ? { field: row.field, quote: row.quote } : row,
      ),
      structuredRecord,
      toolCallsSummary: lookupCtx.toolCallsSummary,
      reviewStatus: 'PENDING_REVIEW',
    });

    return result;
  }
}

function classify(text: string): { department: AgentDepartmentCode; recordType: RecordType } {
  if (/complaint|shikayat|delay|possession.*delay/i.test(text)) {
    return { department: 'CUSTOMER_SERVICE_COMPLAINTS', recordType: 'Complaint' };
  }
  if (/outstanding|recover|overdue|follow up/i.test(text)) {
    return { department: 'RECOVERY', recordType: 'RecoveryCase' };
  }
  if (/installment|payment|pkr|bank|paid|transfer kiya/i.test(text)) {
    return { department: 'FINANCE', recordType: 'PaymentRecord' };
  }
  if (/lead|campaign|call back|interested/i.test(text)) {
    return { department: 'MARKETING_LEADS', recordType: 'Lead' };
  }
  if (/possession|handover|file transfer/i.test(text)) {
    return { department: 'FILE_TRANSFER_POSSESSION', recordType: 'PossessionRequest' };
  }
  return { department: 'SALES', recordType: 'PlotBooking' };
}

function buildRecord(
  recordType: RecordType,
  ctx: {
    plotCode?: string;
    sizeMarla?: number;
    amount?: number;
    block?: string;
    corrections: { field: string; priorValue?: string; correctedValue?: string; evidenceQuote?: string }[];
    ownerName?: string;
    outstandingCount?: number;
    outstandingTotal?: number;
    customerName?: string;
    dealerName?: string;
  },
): AgentExtractionResult['structuredRecord'] {
  switch (recordType) {
    case 'PlotBooking':
      return {
        recordType: 'PlotBooking',
        data: {
          plotCode: ctx.plotCode,
          block: ctx.block,
          sizeMarla: ctx.sizeMarla,
          customerName: ctx.ownerName,
          corrections: ctx.corrections,
        },
      };
    case 'PaymentRecord':
      return {
        recordType: 'PaymentRecord',
        data: {
          plotCode: ctx.plotCode,
          block: ctx.block,
          reportedPayment: ctx.amount
            ? { amount: ctx.amount, currency: 'PKR' as const, channel: 'customer_reported' }
            : undefined,
          verifiedPayment: undefined,
          paymentConfidence: 'reported_only' as const,
          corrections: ctx.corrections,
        },
      };
    case 'RecoveryCase':
      return {
        recordType: 'RecoveryCase',
        data: {
          plotCode: ctx.plotCode,
          ownerName: ctx.ownerName,
          outstandingInstallmentCount: ctx.outstandingCount,
          outstandingTotal: ctx.outstandingTotal,
        },
      };
    case 'Complaint':
      return {
        recordType: 'Complaint',
        data: {
          plotCode: ctx.plotCode,
          customerName: ctx.customerName,
          category: 'possession_delay',
          description: 'Customer reports possession delay.',
        },
      };
    case 'Lead':
      return { recordType: 'Lead', data: { plotInterest: ctx.plotCode, phone: undefined } };
    case 'PossessionRequest':
      return { recordType: 'PossessionRequest', data: { plotCode: ctx.plotCode } };
    default:
      return {
        recordType: 'PlotBooking',
        data: { plotCode: ctx.plotCode, corrections: ctx.corrections },
      };
  }
}