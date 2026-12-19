import {
  AgentExtractionResultSchema,
  agentDepartmentToSlug,
  type AgentExtractionResult,
  type NormalizedInboundMessage,
} from '@estateflow/contracts';
import { prisma } from '@estateflow/db';
import type { Prisma } from '@prisma/client';
import { Injectable, Logger } from '@nestjs/common';

import { apiEnv } from '../env';
import { FixtureAgentRunner } from './fixture-agent.runner';
import { OpenAiAgentRunner } from './openai-agent.runner';

@Injectable()
export class OneInboxAgentService {
  private readonly logger = new Logger(OneInboxAgentService.name);

  constructor(
    private readonly openAiRunner: OpenAiAgentRunner,
    private readonly fixtureRunner: FixtureAgentRunner,
  ) {}

  async processInboxMessage(messageId: string) {
    const row = await prisma.inboxMessage.findUnique({ where: { id: messageId } });
    if (!row) return;

    await prisma.inboxMessage.update({
      where: { id: messageId },
      data: { status: 'processing' },
    });

    const normalized: NormalizedInboundMessage = {
      messageId: row.id,
      channel: row.sourceType,
      rawText: row.rawText,
      receivedAt: row.receivedAt.toISOString(),
    };

    let extraction: AgentExtractionResult;
    try {
      extraction = await this.runAgent(normalized);
    } catch (error) {
      this.logger.warn(`Agent failed for ${messageId}, using fixture runner: ${String(error)}`);
      extraction = await this.fixtureRunner.run(normalized);
    }

    extraction = sanitizeExtraction(extraction);
    AgentExtractionResultSchema.parse(extraction);

    const slug = agentDepartmentToSlug(extraction.department);
    const departmentRow = await prisma.department.findUnique({ where: { slug } });
    if (!departmentRow) {
      await prisma.inboxMessage.update({
        where: { id: messageId },
        data: { status: 'received' },
      });
      return;
    }

    const payload = {
      recordType: extraction.recordType,
      structuredRecord: extraction.structuredRecord,
      evidence: extraction.evidence,
      conflictingFields: extraction.conflictingFields,
      toolCallsSummary: extraction.toolCallsSummary,
      reviewStatus: extraction.reviewStatus,
      agentModel: apiEnv.OPENAI_MODEL,
    };

    await prisma.inboxMessage.update({
      where: { id: messageId },
      data: {
        status: 'draft_ready',
        departmentId: departmentRow.id,
        classificationConfidence: extraction.confidence,
      },
    });

    await prisma.draftRecord.upsert({
      where: { inboxMessageId: messageId },
      create: {
        inboxMessageId: messageId,
        departmentId: departmentRow.id,
        status: 'pending_approval',
        extracted: {
          ...payload,
          departmentCode: extraction.department,
        } as Prisma.InputJsonValue,
        extractionConfidence: extraction.confidence,
        missingFields: extraction.missingFields,
        clarificationQuestions: extraction.followUpQuestion
          ? [extraction.followUpQuestion]
          : [],
      },
      update: {
        departmentId: departmentRow.id,
        status: 'pending_approval',
        extracted: {
          ...payload,
          departmentCode: extraction.department,
        } as Prisma.InputJsonValue,
        extractionConfidence: extraction.confidence,
        missingFields: extraction.missingFields,
        clarificationQuestions: extraction.followUpQuestion
          ? [extraction.followUpQuestion]
          : [],
      },
    });
  }

  async runAgent(normalized: NormalizedInboundMessage) {
    if (this.openAiRunner.isConfigured() && apiEnv.AGENT_USE_OPENAI) {
      return this.openAiRunner.run(normalized);
    }
    return this.fixtureRunner.run(normalized);
  }
}

/** Strip invented verified payments and normalize review state. */
export function sanitizeExtraction(extraction: AgentExtractionResult): AgentExtractionResult {
  const record = { ...extraction };
  record.reviewStatus = 'PENDING_REVIEW';

  if (record.structuredRecord.recordType === 'PaymentRecord') {
    const data = { ...record.structuredRecord.data };
    if (data.paymentConfidence !== 'matched_lookup') {
      data.verifiedPayment = undefined;
      data.paymentConfidence = data.reportedPayment?.amount ? 'reported_only' : 'unknown';
    }
    record.structuredRecord = { recordType: 'PaymentRecord', data };
  }

  return record;
}