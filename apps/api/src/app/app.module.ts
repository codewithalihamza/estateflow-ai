import { Module } from '@nestjs/common';

import { BusinessToolsService } from '../agent/business-tools.service';
import { FixtureAgentRunner } from '../agent/runners/fixture-agent.runner';
import { GeminiAgentRunner } from '../agent/runners/gemini-agent.runner';
import { OneInboxAgentService } from '../agent/one-inbox-agent.service';
import { OpenAiAgentRunner } from '../agent/runners/openai-agent.runner';
import { StaffContextService } from '../auth/staff-context.service';
import { FilesController } from '../files/files.controller';
import { DraftApprovalService } from '../inbox/draft-approval.service';
import { InboxController } from '../inbox/inbox.controller';
import { InboxProcessorService } from '../inbox/inbox.processor';
import { InboxService } from '../inbox/inbox.service';
import { MediaIngestionService } from '../inbox/media/media-ingestion.service';
import { LookupController } from '../lookup/lookup.controller';
import { LookupService } from '../lookup/lookup.service';
import { McpLookupGuard } from '../mcp/mcp-lookup.guard';
import { McpToolsController } from '../mcp/mcp-tools.controller';
import { InboxStorageService } from '../storage/inbox-storage.service';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [],
  controllers: [
    AppController,
    LookupController,
    McpToolsController,
    InboxController,
    FilesController,
  ],
  providers: [
    AppService,
    LookupService,
    McpLookupGuard,
    StaffContextService,
    DraftApprovalService,
    InboxStorageService,
    MediaIngestionService,
    InboxService,
    InboxProcessorService,
    BusinessToolsService,
    FixtureAgentRunner,
    GeminiAgentRunner,
    OpenAiAgentRunner,
    OneInboxAgentService,
  ],
})
export class AppModule {}