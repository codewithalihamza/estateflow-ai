import type OpenAI from 'openai';

import { READONLY_BUSINESS_TOOL_DECLARATIONS } from './business-tool-definitions';

export const READONLY_BUSINESS_TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] =
  READONLY_BUSINESS_TOOL_DECLARATIONS.map((tool) => ({
    type: 'function',
    function: tool,
  }));