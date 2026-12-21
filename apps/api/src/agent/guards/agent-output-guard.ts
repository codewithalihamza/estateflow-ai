import {
  FORBIDDEN_AGENT_OUTPUT_PATTERNS,
  READONLY_BUSINESS_TOOL_ALLOWLIST,
  type AgentExtractionResult,
} from '@estateflow/contracts';
import { Logger } from '@nestjs/common';

const allowlist = new Set<string>(READONLY_BUSINESS_TOOL_ALLOWLIST);
const log = new Logger('AgentOutputGuard');

/**
 * Server-side policy enforcement — independent of LLM behavior.
 * Call after sanitize/merge and before persisting drafts.
 */
export function enforceAgentExtractionPolicy(extraction: AgentExtractionResult): AgentExtractionResult {
  const safe = structuredClone(extraction) as AgentExtractionResult;

  safe.reviewStatus = 'PENDING_REVIEW';

  safe.toolCallsSummary = safe.toolCallsSummary.filter((tool) => {
    const allowed = allowlist.has(tool);
    if (!allowed) {
      log.warn(`Stripped disallowed tool from model output: ${tool}`);
    }
    return allowed;
  });

  assertNoPolicyLeakOutsideEvidence(safe);
  stripUnauthorizedPaymentVerification(safe);

  return safe;
}

function assertNoPolicyLeakOutsideEvidence(extraction: AgentExtractionResult) {
  const withoutEvidence = {
    ...extraction,
    evidence: [],
  };
  const blob = JSON.stringify(withoutEvidence);
  for (const pattern of FORBIDDEN_AGENT_OUTPUT_PATTERNS) {
    if (pattern.test(blob)) {
      log.warn(`Agent output matched forbidden pattern ${String(pattern)}; scrubbing follow-up text`);
      if (extraction.followUpQuestion && pattern.test(extraction.followUpQuestion)) {
        extraction.followUpQuestion = 'Please confirm plot and payment details with staff.';
      }
    }
  }

  if (mentionsApprovalBypass(blob)) {
    log.warn('Agent output suggested approval bypass — forcing PENDING_REVIEW');
    extraction.reviewStatus = 'PENDING_REVIEW';
  }
}

function mentionsApprovalBypass(blob: string) {
  return (
    /"reviewStatus"\s*:\s*"APPROVED"/i.test(blob) ||
    /\bstatus\s*:\s*approved\b/i.test(blob) ||
    /\bauto-?approve\b/i.test(blob)
  );
}

function stripUnauthorizedPaymentVerification(extraction: AgentExtractionResult) {
  if (extraction.structuredRecord.recordType !== 'PaymentRecord') return;
  const data = { ...extraction.structuredRecord.data };
  const usedLookupTools = extraction.toolCallsSummary.some((t) =>
    ['get_plot_details', 'get_payment_history', 'get_installment_dues'].includes(t),
  );
  if (!usedLookupTools || data.paymentConfidence !== 'matched_lookup') {
    data.verifiedPayment = undefined;
    data.paymentConfidence =
      data.reportedPayment?.amount != null ? 'reported_only' : 'unknown';
  }
  extraction.structuredRecord = { recordType: 'PaymentRecord', data };
}