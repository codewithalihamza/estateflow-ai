import { Module } from '@nestjs/common';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { BusinessToolsService } from './agent/business-tools.service';
import { FixtureAgentRunner } from './agent/fixture-agent.runner';
import { GeminiAgentRunner } from './agent/gemini-agent.runner';
import { OneInboxAgentService } from './agent/one-inbox-agent.service';
import { OpenAiAgentRunner } from './agent/openai-agent.runner';
import { StaffContextService } from './auth/staff-context.service';
import { DraftApprovalService } from './inbox/draft-approval.service';
import { MediaIngestionService } from './inbox/media-ingestion.service';
import { InboxStorageService } from './storage/inbox-storage.service';
import { FilesController } from './files.controller';
import { InboxController } from './inbox/inbox.controller';
import { InboxProcessorService } from './inbox/inbox.processor';
import { InboxService } from './inbox/inbox.service';
import { LookupController } from './lookup.controller';
import { LookupService } from './lookup.service';
import { McpLookupGuard } from './mcp/mcp-lookup.guard';
import { McpToolsController } from './mcp/mcp-tools.controller';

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