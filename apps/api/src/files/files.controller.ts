import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';

import { InboxStorageService } from '../storage/inbox-storage.service';

@Controller('files')
export class FilesController {
  constructor(private readonly storage: InboxStorageService) {}

  /** Local dev fallback when Supabase Storage is not configured. */
  @Get(':fileName')
  serve(@Param('fileName') fileName: string, @Res() res: Response) {
    this.storage.streamLocalFile(fileName).pipe(res);
  }
}