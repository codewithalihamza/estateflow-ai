import { describe, expect, it } from 'vitest';

import { computeReviewWorkflowStatus } from './draft-workflow';

describe('computeReviewWorkflowStatus', () => {
  it('maps pipeline and review outcomes', () => {
    expect(
      computeReviewWorkflowStatus({
        processingStatus: 'processing',
      }),
    ).toBe('PROCESSING');

    expect(
      computeReviewWorkflowStatus({
        processingStatus: 'draft_ready',
        draftStatus: 'pending_approval',
        clarificationQuestions: [],
      }),
    ).toBe('PENDING_REVIEW');

    expect(
      computeReviewWorkflowStatus({
        processingStatus: 'draft_ready',
        draftStatus: 'pending_approval',
        clarificationQuestions: ['Which installment?'],
      }),
    ).toBe('NEEDS_CLARIFICATION');

    expect(
      computeReviewWorkflowStatus({
        processingStatus: 'draft_ready',
        draftStatus: 'approved',
      }),
    ).toBe('APPROVED');

    expect(
      computeReviewWorkflowStatus({
        processingStatus: 'draft_ready',
        draftStatus: 'rejected',
      }),
    ).toBe('REJECTED');
  });
});