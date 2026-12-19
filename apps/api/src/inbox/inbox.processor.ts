import type { Department } from '@estateflow/contracts';
import { prisma } from '@estateflow/db';
import type { Prisma } from '@prisma/client';
import { Injectable } from '@nestjs/common';

const RULES: { pattern: RegExp; department: Department; confidence: number }[] = [
  { pattern: /complaint|shikayat|delay|possession/i, department: 'customer_service_and_complaints', confidence: 0.82 },
  { pattern: /installment|payment|pkr|bank|received|finance/i, department: 'finance', confidence: 0.85 },
  { pattern: /recover|outstanding|overdue|dues/i, department: 'recovery', confidence: 0.84 },
  { pattern: /plot|marla|sale|booking/i, department: 'sales', confidence: 0.8 },
  { pattern: /lead|marketing|campaign/i, department: 'marketing_and_leads', confidence: 0.78 },
  { pattern: /transfer|file|possession|handover/i, department: 'file_transfer_and_possession', confidence: 0.8 },
];

@Injectable()
export class InboxProcessorService {
  async processMessage(messageId: string) {
    const message = await prisma.inboxMessage.findUnique({
      where: { id: messageId },
      include: { department: true },
    });
    if (!message) return;

    await prisma.inboxMessage.update({
      where: { id: messageId },
      data: { status: 'processing' },
    });

    const text = message.rawText;
    const match = RULES.find((rule) => rule.pattern.test(text));
    const departmentRow = match
      ? await prisma.department.findUnique({ where: { slug: match.department } })
      : null;

    const plotMatch = text.match(/\b([A-Z]-\d{2,3})\b/i);
    const amountMatch = text.match(/pkr?\s*([\d,]+)/i);

    const missingFields: string[] = [];
    if (!plotMatch) missingFields.push('plotCode');
    if (!amountMatch && /payment|installment|pkr/i.test(text)) missingFields.push('amount');

    const clarificationQuestions =
      missingFields.length > 0
        ? missingFields.map((field) => `Please confirm ${field} for this message.`)
        : [];

    const extracted: Record<string, unknown> = {
      plotCode: plotMatch?.[1]?.toUpperCase(),
      amount: amountMatch?.[1] ? Number(amountMatch[1].replace(/,/g, '')) : undefined,
      notes: previewOnly(text),
    };

    if (departmentRow) {
      await prisma.inboxMessage.update({
        where: { id: messageId },
        data: {
          status: 'draft_ready',
          departmentId: departmentRow.id,
          classificationConfidence: match?.confidence ?? 0.6,
        },
      });

      await prisma.draftRecord.upsert({
        where: { inboxMessageId: messageId },
        create: {
          inboxMessageId: messageId,
          departmentId: departmentRow.id,
          status: 'pending_approval',
          extracted: extracted as Prisma.InputJsonValue,
          extractionConfidence: match?.confidence ?? 0.6,
          missingFields,
          clarificationQuestions,
        },
        update: {
          departmentId: departmentRow.id,
          extracted: extracted as Prisma.InputJsonValue,
          extractionConfidence: match?.confidence ?? 0.6,
          missingFields,
          clarificationQuestions,
          status: 'pending_approval',
        },
      });
    } else {
      await prisma.inboxMessage.update({
        where: { id: messageId },
        data: { status: 'received' },
      });
    }
  }
}

function previewOnly(text: string) {
  return text.length <= 500 ? text : `${text.slice(0, 500)}…`;
}