import { describe, expect, it } from 'vitest';

import {
  FIXTURE_RECEIPT_OCR,
  FIXTURE_ROMAN_URDU_VOICE_TRANSCRIPT,
} from './media-ingestion.fixtures';
import { ocrFromText, voiceFromTranscript } from './media-ingestion.service';

describe('MediaIngestionService helpers', () => {
  it('builds Roman Urdu voice transcription payload for the agent pipeline', () => {
    const result = voiceFromTranscript(FIXTURE_ROMAN_URDU_VOICE_TRANSCRIPT, 'test');
    expect(result.meta.kind).toBe('voice_transcription');
    expect(result.meta.verifiedPayment).toBe(false);
    expect(result.rawTextForAgent).toContain('untrusted STT');
    expect(result.meta.extractedFields).toMatchObject({ plotCode: 'B-117', amount: 150000 });
    expect(result.derivedText).toContain('B-117');
  });

  it('builds receipt OCR payload without verified payment', () => {
    const result = ocrFromText(FIXTURE_RECEIPT_OCR, 'test');
    expect(result.meta.kind).toBe('receipt_ocr');
    expect(result.meta.verifiedPayment).toBe(false);
    expect(result.rawTextForAgent).toContain('not verified');
    expect(result.meta.extractedFields).toMatchObject({
      plotCode: 'B-117',
      amount: 150000,
    });
    expect(result.meta.evidence.length).toBeGreaterThan(0);
  });

  it('flags unclear payment fields when OCR is incomplete', () => {
    const result = ocrFromText('blurry slip photo', 'test');
    expect(result.meta.unclearFields).toContain('reportedPayment.amount');
    expect(result.meta.unclearFields).toContain('plotCode');
  });
});