import { Module } from '@nestjs/common';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { BusinessToolsService } from './agent/business-tools.service';
import { FixtureAgentRunner } from './agent/fixture-agent.runner';
import { OneInboxAgentService } from './agent/one-inbox-agent.service';
import { OpenAiAgentRunner } from './agent/openai-agent.runner';
import { FilesController } from './files.controller';
import { InboxController } from './inbox/inbox.controller';
import { InboxProcessorService } from './inbox/inbox.processor';
import { InboxService } from './inbox/inbox.service';
import { LookupController } from './lookup.controller';
import { LookupService } from './lookup.service';

@Module({
  imports: [],
  controllers: [AppController, LookupController, InboxController, FilesController],
  providers: [
    AppService,
    LookupService,
    InboxService,
    InboxProcessorService,
    BusinessToolsService,
    FixtureAgentRunner,
    OpenAiAgentRunner,
    OneInboxAgentService,
  ],
})
export class AppModule {}