import { describe, expect, it, vi } from 'vitest';

import { InboxProcessorService } from './inbox.processor';

describe('InboxProcessorService', () => {
  it('runs media ingestion before the extraction agent', async () => {
    const order: string[] = [];
    const mediaIngestion = {
      prepareMessageForExtraction: vi.fn(async () => {
        order.push('media');
      }),
    };
    const agent = {
      processInboxMessage: vi.fn(async () => {
        order.push('agent');
      }),
    };

    const processor = new InboxProcessorService(
      mediaIngestion as never,
      agent as never,
    );
    await processor.processMessage('message-id');

    expect(order).toEqual(['media', 'agent']);
  });
});