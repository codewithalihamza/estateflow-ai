import { Injectable } from '@nestjs/common';

import { OneInboxAgentService } from '../agent/one-inbox-agent.service';

@Injectable()
export class InboxProcessorService {
  constructor(private readonly agent: OneInboxAgentService) {}

  async processMessage(messageId: string) {
    await this.agent.processInboxMessage(messageId);
  }
}