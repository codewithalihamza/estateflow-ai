import {
  AgentExtractionResultSchema,
  MediaIngestionMetaSchema,
  agentDepartmentToSlug,
  type AgentExtractionResult,
  type NormalizedInboundMessage,
} from '@estateflow/contracts';
import { prisma } from '@estateflow/db';
import type { Prisma } from '@prisma/client';
import { Injectable, Logger } from '@nestjs/common';

import { apiEnv } from '../env';
import { runAssignmentLookups } from './agent-lookup-orchestrator';
import { BusinessToolsService } from './business-tools.service';
import { FixtureAgentRunner } from './fixture-agent.runner';
import { GeminiAgentRunner } from './gemini-agent.runner';
import { enforceAgentExtractionPolicy } from './agent-output-guard';
import { OpenAiAgentRunner } from './openai-agent.runner';

@Injectable()
export class OneInboxAgentService {
  private readonly logger = new Logger(OneInboxAgentService.name);

  constructor(
    private readonly tools: BusinessToolsService,
    private readonly geminiRunner: GeminiAgentRunner,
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

    extraction = enforceAgentExtractionPolicy(
      mergeAttachmentIngestion(
        sanitizeExtraction(extraction),
        await prisma.attachment.findMany({ where: { inboxMessageId: messageId } }),
      ),
    );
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

    const businessLookups = await this.resolveBusinessLookupsForMessage(
      normalized,
      extraction.recordType,
    );

    const payload = {
      recordType: extraction.recordType,
      structuredRecord: extraction.structuredRecord,
      evidence: extraction.evidence,
      conflictingFields: extraction.conflictingFields,
      toolCallsSummary: extraction.toolCallsSummary,
      businessLookups,
      needsClarification: extraction.needsClarification,
      reviewStatus: extraction.reviewStatus,
      agentModel: this.activeAgentModel(),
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
    if (this.geminiRunner.isConfigured() && apiEnv.AGENT_USE_GEMINI) {
      return this.geminiRunner.run(normalized);
    }
    if (this.openAiRunner.isConfigured() && apiEnv.AGENT_USE_OPENAI) {
      return this.openAiRunner.run(normalized);
    }
    return this.fixtureRunner.run(normalized);
  }

  private activeAgentModel() {
    if (this.geminiRunner.isConfigured() && apiEnv.AGENT_USE_GEMINI) {
      return apiEnv.GOOGLE_GENERATIVE_AI_MODEL;
    }
    if (this.openAiRunner.isConfigured() && apiEnv.AGENT_USE_OPENAI) {
      return apiEnv.OPENAI_MODEL;
    }
    return 'fixture-runner';
  }

  private async resolveBusinessLookupsForMessage(
    normalized: NormalizedInboundMessage,
    recordType: AgentExtractionResult['recordType'],
  ) {
    const plotMatch = normalized.rawText.match(/\b([A-Z]-\d{2,3})\b/i);
    const plotCode = plotMatch?.[1]?.toUpperCase();
    const ctx = await runAssignmentLookups(this.tools, plotCode, {
      includeDues: recordType === 'RecoveryCase' || recordType === 'PaymentRecord',
      includePaymentHistory: recordType === 'PaymentRecord',
    });
    return ctx.businessLookups;
  }
}

function mergeAttachmentIngestion(
  extraction: AgentExtractionResult,
  attachments: { ingestionMeta: unknown }[],
): AgentExtractionResult {
  const merged = { ...extraction, evidence: [...extraction.evidence], missingFields: [...extraction.missingFields] };
  for (const attachment of attachments) {
    const parsed = MediaIngestionMetaSchema.safeParse(attachment.ingestionMeta);
    if (!parsed.success) continue;
    const meta = parsed.data;
    for (const item of meta.evidence) {
      merged.evidence.push({ field: item.field, quote: item.quote });
    }
    for (const field of meta.unclearFields) {
      if (!merged.missingFields.includes(field)) merged.missingFields.push(field);
    }
    if (meta.unclearFields.length > 0) {
      merged.needsClarification = true;
      if (!merged.followUpQuestion) {
        merged.followUpQuestion = `Please confirm: ${meta.unclearFields.join(', ')}`;
      }
    }
  }
  return merged;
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