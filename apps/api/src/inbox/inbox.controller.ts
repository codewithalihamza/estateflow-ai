import {
  Body,
  Controller,
  Get,
  Headers,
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

  @Get('attachments/:attachmentId/download')
  attachmentDownload(
    @Param('attachmentId') attachmentId: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    return this.inboxService.getAttachmentDownloadUrl(attachmentId, headers);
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
  updateDraft(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    return this.inboxService.updateDraftExtracted(id, body, headers);
  }

  @Patch(':id/draft/department')
  changeDepartment(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    return this.inboxService.changeDraftDepartment(id, body, headers);
  }

  @Post(':id/clarification')
  requestClarification(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    return this.inboxService.requestClarification(id, body, headers);
  }

  @Post(':id/approve')
  approve(
    @Param('id') id: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    return this.inboxService.approve(id, headers);
  }

  @Post(':id/reject')
  reject(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    return this.inboxService.reject(id, body, headers);
  }
}