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

import { apiEnv } from '../config/env';
import { runAssignmentLookups } from './agent-lookup-orchestrator';
import { BusinessToolsService } from './business-tools.service';
import { enforceAgentExtractionPolicy } from './guards/agent-output-guard';
import {
  FixtureAgentRunner,
  classify,
  isPlotBookingRequest,
} from './runners/fixture-agent.runner';
import { GeminiAgentRunner } from './runners/gemini-agent.runner';
import { OpenAiAgentRunner } from './runners/openai-agent.runner';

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
    const row = await prisma.inboxMessage.findUnique({
      where: { id: messageId },
      include: { draftRecord: { select: { id: true } } },
    });
    if (!row) return;
    if (row.draftRecord) return;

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

    try {
      const extraction = await this.extractAndValidate(normalized, messageId);
      await this.persistDraft(messageId, normalized, extraction);
    } catch (error) {
      this.logger.warn(
        `Extraction pipeline failed for ${messageId}, using fixture runner: ${String(error)}`,
      );
      try {
        const extraction = await this.extractAndValidate(
          normalized,
          messageId,
          await this.fixtureRunner.run(normalized),
        );
        await this.persistDraft(messageId, normalized, extraction, 'fixture-runner');
      } catch (fallbackError) {
        this.logger.error(
          `Fixture fallback failed for ${messageId}: ${String(fallbackError)}`,
        );
        await prisma.inboxMessage.update({
          where: { id: messageId },
          data: { status: 'received' },
        });
        throw fallbackError;
      }
    }
  }

  private async extractAndValidate(
    normalized: NormalizedInboundMessage,
    messageId: string,
    precomputed?: AgentExtractionResult,
  ): Promise<AgentExtractionResult> {
    let extraction: AgentExtractionResult;
    if (precomputed) {
      extraction = precomputed;
    } else {
      try {
        extraction = await this.runAgent(normalized);
      } catch (error) {
        this.logger.warn(`Agent failed for ${messageId}, using fixture runner: ${String(error)}`);
        extraction = await this.fixtureRunner.run(normalized);
      }
      extraction = await reconcileMisclassifiedBooking(normalized, extraction, this.fixtureRunner);
    }

    extraction = enforceAgentExtractionPolicy(
      mergeAttachmentIngestion(
        sanitizeExtraction(extraction),
        await prisma.attachment.findMany({ where: { inboxMessageId: messageId } }),
      ),
    );
    return AgentExtractionResultSchema.parse(extraction);
  }

  private async persistDraft(
    messageId: string,
    normalized: NormalizedInboundMessage,
    extraction: AgentExtractionResult,
    agentModelOverride?: string,
  ) {
    const slug = agentDepartmentToSlug(extraction.department);
    let departmentRow = await prisma.department.findUnique({ where: { slug } });
    if (!departmentRow) {
      this.logger.warn(`Unknown department slug ${slug} for ${messageId}, using fixture department`);
      const fixture = await this.fixtureRunner.run(normalized);
      const fixtureSlug = agentDepartmentToSlug(fixture.department);
      departmentRow = await prisma.department.findUnique({ where: { slug: fixtureSlug } });
      if (!departmentRow) {
        throw new Error(`Department row missing for slug ${fixtureSlug}`);
      }
      if (fixtureSlug !== slug) {
        extraction = AgentExtractionResultSchema.parse(
          enforceAgentExtractionPolicy(sanitizeExtraction(fixture)),
        );
      }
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
      agentModel: agentModelOverride ?? this.activeAgentModel(),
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

/**
 * LLM agents often misroute Roman Urdu booking requests to Finance when "installment" appears.
 * Re-run deterministic extraction when heuristics strongly indicate PlotBooking.
 */
async function reconcileMisclassifiedBooking(
  normalized: NormalizedInboundMessage,
  extraction: AgentExtractionResult,
  fixtureRunner: FixtureAgentRunner,
): Promise<AgentExtractionResult> {
  const heuristic = classify(normalized.rawText, normalized.channel);
  if (
    extraction.recordType === 'PaymentRecord' &&
    heuristic.recordType === 'PlotBooking' &&
    isPlotBookingRequest(normalized.rawText)
  ) {
    return fixtureRunner.run(normalized);
  }
  return extraction;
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