import {
  ALLOWED_AUDIO_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_INBOX_UPLOAD_BYTES,
} from '@estateflow/contracts';
import { BadRequestException } from '@nestjs/common';

const audioSet = new Set<string>(ALLOWED_AUDIO_MIME_TYPES);
const imageSet = new Set<string>(ALLOWED_IMAGE_MIME_TYPES);

export function assertUploadSize(size: number) {
  if (size <= 0) throw new BadRequestException('Empty file');
  if (size > MAX_INBOX_UPLOAD_BYTES) {
    throw new BadRequestException(`File exceeds ${MAX_INBOX_UPLOAD_BYTES / (1024 * 1024)}MB limit`);
  }
}

export function assertVoiceMime(mime: string) {
  if (!audioSet.has(mime)) {
    throw new BadRequestException(`Unsupported audio type: ${mime}`);
  }
}

export function assertImageMime(mime: string) {
  if (!imageSet.has(mime)) {
    throw new BadRequestException(`Unsupported image type: ${mime}`);
  }
}