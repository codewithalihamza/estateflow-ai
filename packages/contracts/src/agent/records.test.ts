import { describe, expect, it } from 'vitest';

import { AgentExtractionResultSchema, PaymentRecordSchema } from './records';

describe('agent record schemas', () => {
  it('accepts reported-only payment without verified fields', () => {
    const parsed = PaymentRecordSchema.parse({
      plotCode: 'A-118',
      reportedPayment: { amount: 150_000, currency: 'PKR' },
      paymentConfidence: 'reported_only',
    });
    expect(parsed.verifiedPayment).toBeUndefined();
  });

  it('requires PENDING_REVIEW on agent extraction envelope', () => {
    const result = AgentExtractionResultSchema.parse({
      department: 'FINANCE',
      recordType: 'PaymentRecord',
      confidence: 0.9,
      needsClarification: false,
      structuredRecord: {
        recordType: 'PaymentRecord',
        data: { plotCode: 'A-118', paymentConfidence: 'reported_only' },
      },
      reviewStatus: 'PENDING_REVIEW',
    });
    expect(result.reviewStatus).toBe('PENDING_REVIEW');
  });
});