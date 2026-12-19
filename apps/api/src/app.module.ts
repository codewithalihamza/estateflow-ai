import { Module } from '@nestjs/common';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { LookupController } from './lookup.controller';
import { LookupService } from './lookup.service';

@Module({
  imports: [],
  controllers: [AppController, LookupController],
  providers: [AppService, LookupService],
})
export class AppModule {}