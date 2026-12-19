import { describe, expect, it } from 'vitest';

import { normalizeDraftForApproval } from './draft-payload';

describe('normalizeDraftForApproval', () => {
  it('coerces legacy seed payment drafts', () => {
    const payload = normalizeDraftForApproval({
      plotCode: 'B-117',
      ownerName: 'Zubair Ahmed',
      amount: 150000,
      currency: 'PKR',
    });
    expect(payload?.recordType).toBe('PaymentRecord');
    expect(payload?.structuredRecord.recordType).toBe('PaymentRecord');
    if (payload?.structuredRecord.recordType === 'PaymentRecord') {
      expect(payload.structuredRecord.data.reportedPayment?.amount).toBe(150000);
    }
  });
});