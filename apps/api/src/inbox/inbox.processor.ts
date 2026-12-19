import { Injectable } from '@nestjs/common';

import { OneInboxAgentService } from '../agent/one-inbox-agent.service';
import { MediaIngestionService } from './media-ingestion.service';

@Injectable()
export class InboxProcessorService {
  constructor(
    private readonly mediaIngestion: MediaIngestionService,
    private readonly agent: OneInboxAgentService,
  ) {}

  async processMessage(messageId: string) {
    await this.mediaIngestion.prepareMessageForExtraction(messageId);
    await this.agent.processInboxMessage(messageId);
  }
}