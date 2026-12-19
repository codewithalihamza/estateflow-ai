import { z } from 'zod';

export const MediaEvidenceQuoteSchema = z.object({
  field: z.string().min(1),
  quote: z.string().min(1),
  source: z.enum(['stt', 'ocr', 'staff']).default('ocr'),
});

export type MediaEvidenceQuote = z.infer<typeof MediaEvidenceQuoteSchema>;

export const MediaIngestionMetaSchema = z.object({
  provider: z.string().min(1),
  kind: z.enum(['voice_transcription', 'receipt_ocr']),
  language: z.string().optional(),
  transcript: z.string().optional(),
  ocrText: z.string().optional(),
  extractedFields: z.record(z.unknown()).default({}),
  evidence: z.array(MediaEvidenceQuoteSchema).default([]),
  unclearFields: z.array(z.string()).default([]),
  verifiedPayment: z.literal(false).default(false),
});

export type MediaIngestionMeta = z.infer<typeof MediaIngestionMetaSchema>;

export const MAX_INBOX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const ALLOWED_AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/wav',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/x-wav',
] as const;

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;