import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { createReadStream, existsSync } from 'node:fs';
import path from 'node:path';
import type { Response } from 'express';

import { apiEnv } from './env';

@Controller('files')
export class FilesController {
  @Get(':fileName')
  serve(@Param('fileName') fileName: string, @Res() res: Response) {
    const safeName = path.basename(fileName);
    const filePath = path.join(apiEnv.UPLOAD_DIR, safeName);
    if (!existsSync(filePath)) {
      throw new NotFoundException('File not found');
    }
    createReadStream(filePath).pipe(res);
  }
}