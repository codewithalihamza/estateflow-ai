import { Module } from '@nestjs/common';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { FilesController } from './files.controller';
import { InboxController } from './inbox/inbox.controller';
import { InboxProcessorService } from './inbox/inbox.processor';
import { InboxService } from './inbox/inbox.service';
import { LookupController } from './lookup.controller';
import { LookupService } from './lookup.service';

@Module({
  imports: [],
  controllers: [AppController, LookupController, InboxController, FilesController],
  providers: [AppService, LookupService, InboxService, InboxProcessorService],
})
export class AppModule {}