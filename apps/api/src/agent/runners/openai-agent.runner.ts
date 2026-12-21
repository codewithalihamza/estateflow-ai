import {
  AgentExtractionResultSchema,
  READONLY_BUSINESS_TOOL_DECLARATIONS,
  type AgentExtractionResult,
  type NormalizedInboundMessage,
} from '@estateflow/contracts';
import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';

import { apiEnv } from '../../config/env';
import { ONE_INBOX_SYSTEM_PROMPT } from '../agent-prompt';
import { BusinessToolsService } from '../business-tools.service';
import { formatUntrustedInboundUserTurn } from '../inbound-content';

const READONLY_BUSINESS_TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] =
  READONLY_BUSINESS_TOOL_DECLARATIONS.map((tool) => ({
    type: 'function',
    function: tool,
  }));

const MAX_TOOL_TURNS = 8;

export type AgentRunner = {
  run(message: NormalizedInboundMessage): Promise<AgentExtractionResult>;
};

@Injectable()
export class OpenAiAgentRunner implements AgentRunner {
  private client: OpenAI | null = null;

  constructor(private readonly tools: BusinessToolsService) {
    if (apiEnv.OPENAI_API_KEY) {
      this.client = new OpenAI({ apiKey: apiEnv.OPENAI_API_KEY });
    }
  }

  isConfigured() {
    return Boolean(this.client);
  }

  async run(message: NormalizedInboundMessage): Promise<AgentExtractionResult> {
    if (!this.client) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: 'system', content: ONE_INBOX_SYSTEM_PROMPT },
      { role: 'user', content: formatUntrustedInboundUserTurn(message) },
    ];

    for (let turn = 0; turn < MAX_TOOL_TURNS; turn += 1) {
      const response = await this.client.chat.completions.create({
        model: apiEnv.OPENAI_MODEL,
        messages,
        tools: READONLY_BUSINESS_TOOLS,
        tool_choice: 'auto',
      });

      const choice = response.choices[0];
      if (!choice?.message) {
        throw new Error('OpenAI returned no message');
      }

      messages.push(choice.message);

      const toolCalls = choice.message.tool_calls;
      if (!toolCalls?.length) {
        break;
      }

      for (const call of toolCalls) {
        if (call.type !== 'function') continue;
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || '{}') as Record<string, unknown>;
        } catch {
          args = {};
        }
        const output = await this.tools.executeTool(call.function.name, args);
        messages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: output,
        });
      }
    }

    const structured = await this.client.chat.completions.create({
      model: apiEnv.OPENAI_MODEL,
      messages: [
        ...messages,
        {
          role: 'user',
          content:
            'Produce the final extraction JSON. Set reviewStatus to PENDING_REVIEW. Include toolCallsSummary with tool names you used.',
        },
      ],
      response_format: zodResponseFormat(AgentExtractionResultSchema, 'one_inbox_extraction'),
    });

    const content = structured.choices[0]?.message?.content;
    if (!content) {
      throw new Error('OpenAI structured response missing content');
    }

    const parsed = AgentExtractionResultSchema.parse(JSON.parse(content));
    return parsed;
  }
}