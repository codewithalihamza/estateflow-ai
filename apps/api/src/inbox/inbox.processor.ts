import { Injectable, Logger } from '@nestjs/common';

import { OneInboxAgentService } from '../agent/one-inbox-agent.service';
import { MediaIngestionService } from './media/media-ingestion.service';

@Injectable()
export class InboxProcessorService {
  private readonly logger = new Logger(InboxProcessorService.name);
  private readonly inflight = new Map<string, Promise<void>>();

  constructor(
    private readonly mediaIngestion: MediaIngestionService,
    private readonly agent: OneInboxAgentService,
  ) {}

  async processMessage(messageId: string) {
    const existing = this.inflight.get(messageId);
    if (existing) {
      await existing;
      return;
    }

    const task = this.runProcess(messageId);
    this.inflight.set(messageId, task);
    try {
      await task;
    } finally {
      this.inflight.delete(messageId);
    }
  }

  private async runProcess(messageId: string) {
    try {
      await this.mediaIngestion.prepareMessageForExtraction(messageId);
      await this.agent.processInboxMessage(messageId);
    } catch (error) {
      this.logger.error(`Inbox processing failed for ${messageId}: ${String(error)}`);
      throw error;
    }
  }
}