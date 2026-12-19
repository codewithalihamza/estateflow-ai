import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { MAX_INBOX_UPLOAD_BYTES } from '@estateflow/contracts';

import { assertImageMime, assertUploadSize, assertVoiceMime } from './inbox-upload.validation';

describe('inbox upload validation', () => {
  it('rejects oversized files', () => {
    expect(() => assertUploadSize(MAX_INBOX_UPLOAD_BYTES + 1)).toThrow(BadRequestException);
  });

  it('accepts supported audio and image mime types', () => {
    expect(() => assertVoiceMime('audio/webm')).not.toThrow();
    expect(() => assertImageMime('image/jpeg')).not.toThrow();
  });

  it('rejects unsupported mime types', () => {
    expect(() => assertVoiceMime('image/png')).toThrow(/Unsupported audio/);
    expect(() => assertImageMime('application/pdf')).toThrow(/Unsupported image/);
  });
});