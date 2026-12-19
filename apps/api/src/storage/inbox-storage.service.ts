import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { apiEnv } from '../env';

export type StoredObject = {
  bucket: string | null;
  objectKey: string;
  localPath?: string;
};

@Injectable()
export class InboxStorageService {
  private readonly logger = new Logger(InboxStorageService.name);
  private readonly supabase: SupabaseClient | null;

  constructor() {
    if (apiEnv.SUPABASE_URL && apiEnv.SUPABASE_SERVICE_ROLE_KEY) {
      this.supabase = createClient(apiEnv.SUPABASE_URL, apiEnv.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    } else {
      this.supabase = null;
      this.logger.warn('Supabase Storage not configured — using local UPLOAD_DIR fallback');
    }
  }

  usesSupabase() {
    return Boolean(this.supabase);
  }

  async putInboxObject(
    kind: 'audio' | 'image',
    mimeType: string,
    body: Buffer,
    originalName?: string,
  ): Promise<StoredObject> {
    const ext = extensionForMime(mimeType, kind, originalName);
    const objectKey = `inbox/${kind}/${randomUUID()}${ext}`;

    if (this.supabase) {
      const bucket = apiEnv.SUPABASE_INBOX_BUCKET;
      const { error } = await this.supabase.storage.from(bucket).upload(objectKey, body, {
        contentType: mimeType,
        upsert: false,
      });
      if (error) {
        throw new Error(`Supabase upload failed: ${error.message}`);
      }
      return { bucket, objectKey };
    }

    const localPath = path.join(apiEnv.UPLOAD_DIR, path.basename(objectKey));
    await mkdir(apiEnv.UPLOAD_DIR, { recursive: true });
    await writeFile(localPath, body);
    return { bucket: null, objectKey: path.basename(objectKey), localPath };
  }

  async readObjectBytes(stored: StoredObject): Promise<Buffer> {
    if (this.supabase && stored.bucket) {
      const { data, error } = await this.supabase.storage.from(stored.bucket).download(stored.objectKey);
      if (error || !data) {
        throw new NotFoundException('Attachment object not found in storage');
      }
      return Buffer.from(await data.arrayBuffer());
    }
    const localPath =
      stored.localPath ?? path.join(apiEnv.UPLOAD_DIR, path.basename(stored.objectKey));
    if (!existsSync(localPath)) {
      throw new NotFoundException('Attachment file not found');
    }
    return readFile(localPath);
  }

  /** Authorized, time-limited URL for staff clients (Supabase signed URL or local API proxy). */
  async createAuthorizedDownloadUrl(stored: StoredObject): Promise<string> {
    if (this.supabase && stored.bucket) {
      const { data, error } = await this.supabase.storage
        .from(stored.bucket)
        .createSignedUrl(stored.objectKey, apiEnv.SUPABASE_SIGNED_URL_TTL_SECONDS);
      if (error || !data?.signedUrl) {
        throw new Error(`Signed URL failed: ${error?.message ?? 'unknown'}`);
      }
      return data.signedUrl;
    }
    const fileName = path.basename(stored.objectKey);
    return `${apiEnv.API_PUBLIC_URL}/files/${encodeURIComponent(fileName)}`;
  }

  streamLocalFile(fileName: string) {
    const safeName = path.basename(fileName);
    const filePath = path.join(apiEnv.UPLOAD_DIR, safeName);
    if (!existsSync(filePath)) {
      throw new NotFoundException('File not found');
    }
    return createReadStream(filePath);
  }
}

function extensionForMime(mime: string, kind: 'audio' | 'image', originalName?: string) {
  const fromName = originalName ? path.extname(originalName) : '';
  if (fromName) return fromName;
  if (kind === 'image') {
    if (mime === 'image/png') return '.png';
    if (mime === 'image/webp') return '.webp';
    return '.jpg';
  }
  if (mime === 'audio/wav') return '.wav';
  if (mime === 'audio/mpeg') return '.mp3';
  if (mime === 'audio/ogg') return '.ogg';
  return '.webm';
}