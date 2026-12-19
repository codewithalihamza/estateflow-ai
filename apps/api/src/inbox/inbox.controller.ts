import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

import { InboxService } from './inbox.service';

@Controller('inbox')
export class InboxController {
  constructor(private readonly inboxService: InboxService) {}

  @Get()
  list(@Query() query: Record<string, string | undefined>) {
    return this.inboxService.listInbox(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.inboxService.getMessage(id);
  }

  @Post('messages/text')
  createText(@Body() body: unknown) {
    return this.inboxService.createTextMessage(body);
  }

  @Post('messages/image')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  uploadImage(@UploadedFile() file: Express.Multer.File) {
    return this.inboxService.uploadMedia(file, 'image');
  }

  @Post('messages/voice')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  uploadVoice(@UploadedFile() file: Express.Multer.File) {
    return this.inboxService.uploadMedia(file, 'voice_note');
  }

  @Patch(':id/draft')
  updateDraft(@Param('id') id: string, @Body() body: { extracted?: Record<string, unknown> }) {
    return this.inboxService.updateDraftExtracted(id, body.extracted ?? {});
  }

  @Post(':id/approve')
  approve(@Param('id') id: string) {
    return this.inboxService.approve(id);
  }

  @Post(':id/reject')
  reject(@Param('id') id: string) {
    return this.inboxService.reject(id);
  }
}