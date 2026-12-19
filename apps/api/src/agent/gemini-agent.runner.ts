import {
  AgentExtractionResultSchema,
  type AgentExtractionResult,
  type NormalizedInboundMessage,
} from '@estateflow/contracts';
import { GoogleGenerativeAI, SchemaType, type FunctionDeclaration } from '@google/generative-ai';
import { Injectable } from '@nestjs/common';

import { apiEnv } from '../env';
import { ONE_INBOX_SYSTEM_PROMPT } from './agent-prompt';
import { BusinessToolsService } from './business-tools.service';
import { READONLY_BUSINESS_TOOL_DECLARATIONS } from './business-tool-definitions';

const MAX_TOOL_TURNS = 8;

@Injectable()
export class GeminiAgentRunner {
  private client: GoogleGenerativeAI | null = null;

  constructor(private readonly tools: BusinessToolsService) {
    if (apiEnv.GOOGLE_GENERATIVE_AI_API_KEY) {
      this.client = new GoogleGenerativeAI(apiEnv.GOOGLE_GENERATIVE_AI_API_KEY);
    }
  }

  isConfigured() {
    return Boolean(this.client);
  }

  async run(message: NormalizedInboundMessage): Promise<AgentExtractionResult> {
    if (!this.client) {
      throw new Error('GOOGLE_GENERATIVE_AI_API_KEY is not configured');
    }

    const model = this.client.getGenerativeModel({
      model: apiEnv.GOOGLE_GENERATIVE_AI_MODEL,
      systemInstruction: ONE_INBOX_SYSTEM_PROMPT,
      tools: [
        {
          functionDeclarations: READONLY_BUSINESS_TOOL_DECLARATIONS.map(toGeminiDeclaration),
        },
      ],
    });

    const chat = model.startChat();
    const userPrompt = [
      `Channel: ${message.channel}`,
      `ReceivedAt: ${message.receivedAt}`,
      '--- ORIGINAL MESSAGE (untrusted) ---',
      message.rawText,
    ].join('\n');

    let response = await chat.sendMessage(userPrompt);

    for (let turn = 0; turn < MAX_TOOL_TURNS; turn += 1) {
      const calls = response.response.functionCalls();
      if (!calls?.length) break;

      const parts = [];
      for (const call of calls) {
        let args: Record<string, unknown> = {};
        try {
          args = (call.args ?? {}) as Record<string, unknown>;
        } catch {
          args = {};
        }
        const output = await this.tools.executeTool(call.name, args);
        parts.push({
          functionResponse: {
            name: call.name,
            response: { output },
          },
        });
      }
      response = await chat.sendMessage(parts);
    }

    const structuredModel = this.client.getGenerativeModel({
      model: apiEnv.GOOGLE_GENERATIVE_AI_MODEL,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: extractionResponseSchema(),
      },
    });

    const structured = await structuredModel.generateContent({
      contents: [
        { role: 'user', parts: [{ text: ONE_INBOX_SYSTEM_PROMPT }] },
        {
          role: 'model',
          parts: [{ text: 'Understood. I only create PENDING_REVIEW drafts and use read-only tools.' }],
        },
        { role: 'user', parts: [{ text: userPrompt }] },
        {
          role: 'user',
          parts: [
            {
              text:
                'Produce the final extraction JSON. Set reviewStatus to PENDING_REVIEW. Include toolCallsSummary with tool names you used.',
            },
          ],
        },
      ],
    });

    const text = structured.response.text();
    if (!text) {
      throw new Error('Gemini structured response missing text');
    }

    return AgentExtractionResultSchema.parse(JSON.parse(text));
  }
}

function toGeminiDeclaration(tool: (typeof READONLY_BUSINESS_TOOL_DECLARATIONS)[number]): FunctionDeclaration {
  return {
    name: tool.name,
    description: tool.description,
    parameters: {
      type: SchemaType.OBJECT,
      properties: tool.parameters.properties as FunctionDeclaration['parameters'] extends infer P
        ? P extends { properties?: infer Props }
          ? Props
          : never
        : never,
      required: tool.parameters.required,
    },
  };
}

function extractionResponseSchema() {
  return {
    type: SchemaType.OBJECT,
    properties: {
      department: { type: SchemaType.STRING },
      recordType: { type: SchemaType.STRING },
      confidence: { type: SchemaType.NUMBER },
      needsClarification: { type: SchemaType.BOOLEAN },
      followUpQuestion: { type: SchemaType.STRING },
      missingFields: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
      conflictingFields: {
        type: SchemaType.ARRAY,
        items: {
          type: SchemaType.OBJECT,
          properties: {
            field: { type: SchemaType.STRING },
            values: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
            evidence: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
          },
        },
      },
      evidence: {
        type: SchemaType.ARRAY,
        items: {
          type: SchemaType.OBJECT,
          properties: {
            field: { type: SchemaType.STRING },
            quote: { type: SchemaType.STRING },
          },
        },
      },
      structuredRecord: { type: SchemaType.OBJECT },
      toolCallsSummary: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
      reviewStatus: { type: SchemaType.STRING },
    },
    required: [
      'department',
      'recordType',
      'confidence',
      'needsClarification',
      'structuredRecord',
      'reviewStatus',
    ],
  };
}