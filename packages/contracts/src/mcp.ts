import { z } from 'zod';

import { BUSINESS_TOOL_NAMES } from './agent/business-tools';

export const McpExecuteToolBodySchema = z.object({
  arguments: z.record(z.unknown()).optional(),
});

export type McpExecuteToolBody = z.infer<typeof McpExecuteToolBodySchema>;

export const McpToolNameParamSchema = z.object({
  tool: z.enum(BUSINESS_TOOL_NAMES),
});

export type McpToolNameParam = z.infer<typeof McpToolNameParamSchema>;