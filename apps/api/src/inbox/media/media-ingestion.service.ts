import {
  MediaIngestionMetaSchema,
  type MediaIngestionMeta,
} from '@estateflow/contracts';
import { prisma } from '@estateflow/db';
import type { Prisma } from '@prisma/client';
import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import { toFile } from 'openai/uploads';
import { GoogleGenerativeAI } from '@google/generative-ai';

import { apiEnv } from '../../config/env';
import { InboxStorageService, type StoredObject } from '../../storage/inbox-storage.service';
import {
  FIXTURE_RECEIPT_OCR,
  FIXTURE_ROMAN_URDU_VOICE_TRANSCRIPT,
} from './media-ingestion.fixtures';

type IngestResult = {
  derivedText: string;
  rawTextForAgent: string;
  meta: MediaIngestionMeta;
};

@Injectable()
export class MediaIngestionService {
  private readonly logger = new Logger(MediaIngestionService.name);
  private openai: OpenAI | null = null;
  private gemini: GoogleGenerativeAI | null = null;

  constructor(private readonly storage: InboxStorageService) {
    if (apiEnv.OPENAI_API_KEY) {
      this.openai = new OpenAI({ apiKey: apiEnv.OPENAI_API_KEY });
    }
    if (apiEnv.GOOGLE_GENERATIVE_AI_API_KEY) {
      this.gemini = new GoogleGenerativeAI(apiEnv.GOOGLE_GENERATIVE_AI_API_KEY);
    }
  }

  async prepareMessageForExtraction(messageId: string) {
    const row = await prisma.inboxMessage.findUnique({
      where: { id: messageId },
      include: { attachments: true },
    });
    if (!row) return;
    if (row.sourceType !== 'voice_note' && row.sourceType !== 'image') return;
    if (!row.attachments.length) return;

    const attachment = row.attachments[0];
    if (!attachment) return;
    const stored: StoredObject = {
      bucket: attachment.storageBucket,
      objectKey: attachment.storagePath,
    };
    const bytes = await this.storage.readObjectBytes(stored);
    const mime = attachment.mimeType ?? 'application/octet-stream';

    let result: IngestResult;
    if (row.sourceType === 'voice_note') {
      result = await this.ingestVoice(bytes, mime);
    } else {
      result = await this.ingestReceiptImage(bytes, mime);
    }

    MediaIngestionMetaSchema.parse(result.meta);

    await prisma.$transaction([
      prisma.attachment.update({
        where: { id: attachment.id },
        data: {
          derivedText: result.derivedText,
          ingestionMeta: result.meta as Prisma.InputJsonValue,
        },
      }),
      prisma.inboxMessage.update({
        where: { id: messageId },
        data: { rawText: result.rawTextForAgent },
      }),
    ]);
  }

  private async ingestVoice(buffer: Buffer, mimeType: string): Promise<IngestResult> {
    if (apiEnv.MEDIA_USE_FIXTURE) {
      return voiceFromTranscript(FIXTURE_ROMAN_URDU_VOICE_TRANSCRIPT, 'fixture');
    }
    if (this.openai) {
      try {
        const transcription = await this.openai.audio.transcriptions.create({
          file: await toFile(buffer, 'voice.webm', { type: mimeType }),
          model: 'whisper-1',
          response_format: 'verbose_json',
        });
        const text = transcription.text?.trim() ?? '';
        const language = 'language' in transcription ? String(transcription.language ?? '') : undefined;
        return voiceFromTranscript(text, 'openai-whisper', language);
      } catch (error) {
        this.logger.warn(`Whisper failed, trying Gemini: ${String(error)}`);
      }
    }
    if (this.gemini) {
      const text = await this.geminiTranscribeAudio(buffer, mimeType);
      return voiceFromTranscript(text, 'google-gemini-stt');
    }
    return voiceFromTranscript(FIXTURE_ROMAN_URDU_VOICE_TRANSCRIPT, 'fixture-fallback');
  }

  private async ingestReceiptImage(buffer: Buffer, mimeType: string): Promise<IngestResult> {
    if (apiEnv.MEDIA_USE_FIXTURE) {
      return ocrFromText(FIXTURE_RECEIPT_OCR, 'fixture');
    }
    if (this.gemini) {
      try {
        const text = await this.geminiReceiptOcr(buffer, mimeType);
        return ocrFromText(text, 'google-gemini-vision');
      } catch (error) {
        this.logger.warn(`Gemini OCR failed: ${String(error)}`);
      }
    }
    if (this.openai) {
      const text = await this.openAiReceiptOcr(buffer, mimeType);
      return ocrFromText(text, 'openai-vision');
    }
    return ocrFromText(FIXTURE_RECEIPT_OCR, 'fixture-fallback');
  }

  private async geminiTranscribeAudio(buffer: Buffer, mimeType: string) {
    if (!this.gemini) return '';
    const model = this.gemini.getGenerativeModel({ model: apiEnv.GOOGLE_GENERATIVE_AI_MODEL });
    const response = await model.generateContent([
      {
        inlineData: {
          data: buffer.toString('base64'),
          mimeType,
        },
      },
      {
        text:
          'Transcribe this voice note verbatim. The speaker may use English, Urdu, or Roman Urdu (Latin script). Return transcription only.',
      },
    ]);
    return response.response.text().trim();
  }

  private async geminiReceiptOcr(buffer: Buffer, mimeType: string) {
    if (!this.gemini) return '';
    const model = this.gemini.getGenerativeModel({ model: apiEnv.GOOGLE_GENERATIVE_AI_MODEL });
    const response = await model.generateContent([
      {
        inlineData: {
          data: buffer.toString('base64'),
          mimeType,
        },
      },
      {
        text: `You are OCR for bank deposit slips and payment receipts (Pakistan real estate context).
Extract plain text and key payment fields if visible: amount (PKR), date, plot/code, payer name, reference.
This is NOT payment verification — staff must confirm later.
Return a short plain-text summary followed by lines: amount: ..., date: ..., plotCode: ..., payer: ..., reference: ...`,
      },
    ]);
    return response.response.text().trim();
  }

  private async openAiReceiptOcr(buffer: Buffer, mimeType: string) {
    if (!this.openai) return '';
    const base64 = buffer.toString('base64');
    const response = await this.openai.chat.completions.create({
      model: apiEnv.OPENAI_MODEL,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'OCR this receipt/deposit slip. Extract amount (PKR), date, plot code, payer. Untrusted OCR only.',
            },
            {
              type: 'image_url',
              image_url: { url: `data:${mimeType};base64,${base64}` },
            },
          ],
        },
      ],
    });
    return response.choices[0]?.message?.content?.trim() ?? '';
  }
}

export function voiceFromTranscript(
  transcript: string,
  provider: string,
  language?: string,
): IngestResult {
  const trimmed = transcript.trim();
  const unclear: string[] = [];
  const fields = extractPaymentHints(trimmed);
  if (!fields.amount) unclear.push('reportedPayment.amount');
  if (!fields.plotCode) unclear.push('plotCode');

  const meta: MediaIngestionMeta = {
    provider,
    kind: 'voice_transcription',
    language,
    transcript: trimmed,
    extractedFields: fields,
    evidence: evidenceFromText(trimmed, 'stt'),
    unclearFields: unclear,
    verifiedPayment: false,
  };

  const rawTextForAgent = [
    '[Voice note — original audio preserved; transcription is untrusted STT]',
    trimmed,
    unclear.length
      ? `Clarification may be required for: ${unclear.join(', ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  return { derivedText: trimmed, rawTextForAgent, meta };
}

export function ocrFromText(ocrText: string, provider: string): IngestResult {
  const trimmed = ocrText.trim();
  const fields = extractPaymentHints(trimmed);
  const unclear: string[] = [];
  if (!fields.amount) unclear.push('reportedPayment.amount');
  if (!fields.plotCode) unclear.push('plotCode');
  if (!fields.payer) unclear.push('payer');
  if (!fields.date) unclear.push('paymentDate');

  const meta: MediaIngestionMeta = {
    provider,
    kind: 'receipt_ocr',
    ocrText: trimmed,
    extractedFields: fields,
    evidence: evidenceFromText(trimmed, 'ocr'),
    unclearFields: unclear,
    verifiedPayment: false,
  };

  const rawTextForAgent = [
    '[Receipt/deposit slip image — original preserved; OCR is untrusted]',
    trimmed,
    'Reported payment is not verified until staff approval.',
    unclear.length ? `Unclear fields: ${unclear.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return { derivedText: trimmed, rawTextForAgent, meta };
}

function extractPaymentHints(text: string): Record<string, unknown> {
  const amountMatch = text.match(/(?:pkr|rs\.?|rupay|amount)\s*[:-]?\s*([\d,]+)/i);
  const plotMatch = text.match(/\b([A-Z]-\d{2,3})\b/i);
  const dateMatch = text.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/);
  const payerMatch = text.match(/payer\s*[:-]\s*([^\n]+)/i);
  const refMatch = text.match(/reference\s*[:-]\s*([^\n]+)/i);

  const amount = amountMatch?.[1] ? Number(amountMatch[1].replace(/,/g, '')) : undefined;

  return {
    amount,
    plotCode: plotMatch?.[1]?.toUpperCase(),
    date: dateMatch?.[1],
    payer: payerMatch?.[1]?.trim(),
    reference: refMatch?.[1]?.trim(),
  };
}

function evidenceFromText(text: string, source: 'stt' | 'ocr') {
  const snippets: { field: string; quote: string; source: 'stt' | 'ocr' }[] = [];
  const amountMatch = text.match(/(?:pkr|rs\.?)[^\n]{0,40}/i);
  if (amountMatch) snippets.push({ field: 'amount', quote: amountMatch[0], source });
  const plotMatch = text.match(/\b[A-Z]-\d{2,3}\b/i);
  if (plotMatch) snippets.push({ field: 'plotCode', quote: plotMatch[0], source });
  if (!snippets.length && text) {
    snippets.push({ field: 'rawText', quote: text.slice(0, 240), source });
  }
  return snippets;
}