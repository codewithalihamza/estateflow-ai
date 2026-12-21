import {
  AgentExtractionResultSchema,
  type AgentDepartmentCode,
  type AgentExtractionResult,
  type NormalizedInboundMessage,
  type RecordType,
} from '@estateflow/contracts';
import { Injectable } from '@nestjs/common';

import { runAssignmentLookups } from '../agent-lookup-orchestrator';
import { BusinessToolsService } from '../business-tools.service';

@Injectable()
export class FixtureAgentRunner {
  constructor(private readonly tools: BusinessToolsService) {}

  async run(message: NormalizedInboundMessage): Promise<AgentExtractionResult> {
    const text = message.rawText;
    const plotMatch = text.match(/\b([A-Z]-\d{2,3})\b/i);
    const plotCode = plotMatch?.[1]?.toUpperCase();

    const { department, recordType } = classify(text, message.channel);
    const lookupCtx = await runAssignmentLookups(this.tools, plotCode, {
      includeDues: recordType === 'RecoveryCase' || recordType === 'PaymentRecord',
      includePaymentHistory: recordType === 'PaymentRecord',
    });

    const amount = extractPaymentAmount(text);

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
        : blockD && !blockC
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

    const phoneMatch =
      text.match(/(?:phone|\+92|03)\d[\d\s-]{8,12}/i) ??
      text.match(/\((0\d{10})\)/);
    const phone = phoneMatch?.[0]?.replace(/[()\s]/g, '').replace(/^phone/i, '');

    const missingFields = collectMissingFields({
      text,
      recordType,
      amount,
      plotCode,
      plotFound: Boolean(lookupCtx.plotCode),
      phone,
    });

    const followUpQuestion = buildFollowUpQuestion(missingFields, recordType, amount, text);

    const customerName = extractPersonName(text) ?? lookupCtx.ownerName ?? lookupCtx.customerName;
    const dealerFromMessage = extractDealerFromMessage(text);
    const installmentNumber = text.match(/installment\s*(\d+)/i)?.[1];

    const structuredRecord = buildRecord(text, recordType, {
      plotCode: lookupCtx.plotCode ?? plotCode,
      sizeMarla: lookupCtx.sizeMarla ? Number(lookupCtx.sizeMarla) : extractSizeMarla(text),
      amount,
      block: blockD ? 'D' : blockC ? 'C' : extractBlockLetter(text),
      corrections,
      ownerName: lookupCtx.ownerName,
      outstandingCount: lookupCtx.outstandingInstallmentCount,
      outstandingTotal: lookupCtx.outstandingTotal,
      customerName,
      dealerName: dealerFromMessage ?? lookupCtx.dealerName,
      phone,
      installmentNumber: installmentNumber ? Number(installmentNumber) : undefined,
      plotInterest: extractPlotInterest(text),
      leadSource: /marketing lead/i.test(text) ? 'inbound_call' : undefined,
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
      ].map((row) => ('source' in row ? { field: row.field, quote: row.quote } : row)),
      structuredRecord,
      toolCallsSummary: lookupCtx.toolCallsSummary,
      reviewStatus: 'PENDING_REVIEW',
    });

    return result;
  }
}

/** Roman Urdu / English plot reservation — not a finance payment report. */
export function isPlotBookingRequest(text: string): boolean {
  return (
    /book\s*kar(?:\s*dein|\s*dena|\s*dain|\s*do)?/i.test(text) ||
    /\breserve\b/i.test(text) ||
    (/client\s*:/i.test(text) && /(?:price|rate)\s+\d+\s*lac/i.test(text)) ||
    /token\s+\d+\s*lac/i.test(text)
  );
}

export function classify(
  text: string,
  channel: NormalizedInboundMessage['channel'],
): { department: AgentDepartmentCode; recordType: RecordType } {
  if (/street\s*light|streetlight/i.test(text)) {
    return { department: 'CUSTOMER_SERVICE_COMPLAINTS', recordType: 'Complaint' };
  }
  if (/complaint|shikayat|delay|broken/i.test(text) && !/installment reminder|duplicate sms/i.test(text)) {
    if (/possession.*delay/i.test(text)) {
      return { department: 'CUSTOMER_SERVICE_COMPLAINTS', recordType: 'Complaint' };
    }
    if (/street|light/i.test(text) || /complaint/i.test(text)) {
      return { department: 'CUSTOMER_SERVICE_COMPLAINTS', recordType: 'Complaint' };
    }
  }
  if (/marketing lead|call back|interested in/i.test(text)) {
    return { department: 'MARKETING_LEADS', recordType: 'Lead' };
  }
  if (/outstanding|recover|overdue|follow up/i.test(text)) {
    return { department: 'RECOVERY', recordType: 'RecoveryCase' };
  }
  if (
    /keys|possession|handover|collect/i.test(text) &&
    !/\b[A-Z]-\d{2,3}\b/i.test(text)
  ) {
    return { department: 'FILE_TRANSFER_POSSESSION', recordType: 'PossessionRequest' };
  }
  if (/duplicate sms|already sent.*notice|reminder: installment/i.test(text)) {
    return { department: 'FINANCE', recordType: 'PaymentRecord' };
  }
  if (/dealer commission|agency license|capital associates/i.test(text)) {
    return { department: 'SALES', recordType: 'PlotBooking' };
  }
  if (isPlotBookingRequest(text)) {
    return { department: 'SALES', recordType: 'PlotBooking' };
  }
  if (
    channel === 'voice_note' ||
    /\b(?:paid|payment|pkr|rs\.?|bank|transfer\s+kiya|receipt|deposit\s+slip|jama\s+karwa)/i.test(
      text,
    ) ||
    /\binstallment\s+(?:#|no\.?|number|[1-9])/i.test(text) ||
    /installment\s+jama/i.test(text) ||
    /late\s+fee/i.test(text)
  ) {
    return { department: 'FINANCE', recordType: 'PaymentRecord' };
  }
  if (/lead|campaign/i.test(text)) {
    return { department: 'MARKETING_LEADS', recordType: 'Lead' };
  }
  if (/possession|handover|file transfer/i.test(text)) {
    return { department: 'FILE_TRANSFER_POSSESSION', recordType: 'PossessionRequest' };
  }
  return { department: 'SALES', recordType: 'PlotBooking' };
}

function collectMissingFields(ctx: {
  text: string;
  recordType: RecordType;
  amount?: number;
  plotCode?: string;
  plotFound: boolean;
  phone?: string;
}): string[] {
  const missing: string[] = [];

  if ((ctx.recordType === 'PlotBooking' || ctx.recordType === 'PaymentRecord') && !ctx.plotCode) {
    missing.push('plotCode');
  }
  if (ctx.plotCode && !ctx.plotFound) {
    missing.push('plotCode_lookup');
  }

  if (ctx.recordType === 'PaymentRecord') {
    if (!ctx.amount) missing.push('reportedPayment.amount');
    if (ctx.amount && !hasInstallmentReference(ctx.text)) {
      missing.push('installmentNumber');
    }
    if (/street\s*light/i.test(ctx.text)) {
      missing.push('paymentVerification');
    }
    if (/duplicate sms|already sent.*notice/i.test(ctx.text)) {
      missing.push('duplicateNotificationReference');
    }
  }

  if (ctx.recordType === 'Complaint' && /pkr|transfer|installment|paid/i.test(ctx.text)) {
    missing.push('paymentVerification');
  }

  if (ctx.recordType === 'PlotBooking') {
    if (!ctx.phone && !/(?:phone|\+92|03)\d/i.test(ctx.text)) {
      missing.push('phone');
    }
    if (
      /saira malik/i.test(ctx.text) &&
      !/(price|pkr|rs\.?|lakh|crore)/i.test(ctx.text)
    ) {
      missing.push('agreedPrice');
    }
    if (/dealer commission|license number/i.test(ctx.text)) {
      missing.push('dealerCommissionRate', 'dealerLicenseNumber');
    }
  }

  if (ctx.recordType === 'PossessionRequest' && !ctx.plotCode) {
    missing.push('plotCode', 'customerName');
  }

  return missing;
}

function buildFollowUpQuestion(
  missingFields: string[],
  recordType: RecordType,
  amount: number | undefined,
  text: string,
): string | undefined {
  if (missingFields.length > 0) {
    return `Please confirm ${missingFields.join(', ')} for this message.`;
  }
  if (recordType === 'PaymentRecord' && amount && !hasInstallmentReference(text)) {
    return 'Which installment number does this payment apply to?';
  }
  return undefined;
}

function hasInstallmentReference(text: string): boolean {
  return (
    /installment\s*(?:#|no\.?|number)?\s*[1-9]\d?\b(?!\s*,\s*\d{3})/i.test(text) ||
    /installment\s*[1-9]\d?\s*(?:due|reminder|paid|outstanding)/i.test(text)
  );
}

function extractPaymentAmount(text: string): number | undefined {
  const patterns = [
    /(?:pkr|rs\.?|rupay)\s*([\d,]+)/i,
    /([\d,]+)\s*(?:pkr|rs\.?|rupay)/i,
    /(?:paid|transfer(?:red| kiye)?|received)\s*(?:pkr|rs\.?)?\s*([\d,]+)/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const value = Number(match[1].replace(/,/g, ''));
      if (value >= 100) return value;
    }
  }
  return undefined;
}

function extractDealerFromMessage(text: string): string | undefined {
  const estate =
    text.match(
      /\b([A-Za-z][\w\s]*(?:Estate|Associates|Properties|Agency))(?:\s*-\s*[A-Za-z]+)?\s*$/i,
    )?.[1] ?? text.match(/\b(Rehmat\s+Estate)\b/i)?.[1];
  return estate?.trim();
}

function extractPersonName(text: string): string | undefined {
  const labeled =
    text.match(/client\s*:\s*([A-Za-z]+(?:\s+[A-Za-z]+)+)/i)?.[1] ??
    text.match(/(?:for|customer|lead:)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i)?.[1] ??
    text.match(/([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s*\(0\d{10}\)/)?.[1] ??
    text.match(/([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?),\s*\+?\d/)?.[1];
  if (labeled) return labeled.trim();
  const emDash = text.match(/—\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/)?.[1];
  return emDash?.trim();
}

function extractSizeMarla(text: string): number | undefined {
  const match = text.match(/(\d+)\s*marla/i);
  return match ? Number(match[1]) : undefined;
}

function extractBlockLetter(text: string): string | undefined {
  const match = text.match(/block\s+([A-Z])/i);
  return match?.[1]?.toUpperCase();
}

function extractPlotInterest(text: string): string | undefined {
  if (/block\s+[A-Z]/i.test(text)) {
    return text.match(/block\s+([A-Z])/i)?.[0] ?? undefined;
  }
  return undefined;
}

function buildRecord(
  text: string,
  recordType: RecordType,
  ctx: {
    plotCode?: string;
    sizeMarla?: number;
    amount?: number;
    block?: string;
    corrections: {
      field: string;
      priorValue?: string;
      correctedValue?: string;
      evidenceQuote?: string;
    }[];
    ownerName?: string;
    outstandingCount?: number;
    outstandingTotal?: number;
    customerName?: string;
    dealerName?: string;
    phone?: string;
    installmentNumber?: number;
    plotInterest?: string;
    leadSource?: string;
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
          customerName: ctx.customerName,
          phone: ctx.phone,
          corrections: ctx.corrections,
          dealerName: ctx.dealerName,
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
          installmentNumber: ctx.installmentNumber,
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
          category: /street\s*light|streetlight/i.test(text) ? 'street_light' : 'possession_delay',
          description: 'Customer service issue reported in inbound message.',
        },
      };
    case 'Lead':
      return {
        recordType: 'Lead',
        data: {
          customerName: ctx.customerName,
          phone: ctx.phone,
          plotInterest: ctx.plotInterest,
          sizeMarla: ctx.sizeMarla,
          source: ctx.leadSource,
        },
      };
    case 'PossessionRequest':
      return { recordType: 'PossessionRequest', data: { plotCode: ctx.plotCode } };
    default:
      return {
        recordType: 'PlotBooking',
        data: { plotCode: ctx.plotCode, corrections: ctx.corrections },
      };
  }
}