import { z } from 'zod';

export const BUSINESS_TOOL_NAMES = [
  'search_plot',
  'get_plot_details',
  'get_owner',
  'search_dealer',
  'get_installment_dues',
  'get_payment_history',
] as const;

export type BusinessToolName = (typeof BUSINESS_TOOL_NAMES)[number];

export const SearchPlotArgsSchema = z.object({
  query: z.string().min(1).max(64),
  limit: z.number().int().min(1).max(10).default(5),
});

export const GetPlotDetailsArgsSchema = z.object({
  plotCode: z.string().min(1).max(32),
});

export const GetOwnerArgsSchema = z.object({
  ownerId: z.string().uuid(),
});

export const SearchDealerArgsSchema = z.object({
  query: z.string().min(1).max(128),
  limit: z.number().int().min(1).max(10).default(5),
});

export const PlotCodeArgsSchema = z.object({
  plotCode: z.string().min(1).max(32),
});

export const BusinessToolArgsSchemas = {
  search_plot: SearchPlotArgsSchema,
  get_plot_details: GetPlotDetailsArgsSchema,
  get_owner: GetOwnerArgsSchema,
  search_dealer: SearchDealerArgsSchema,
  get_installment_dues: PlotCodeArgsSchema,
  get_payment_history: PlotCodeArgsSchema,
} as const;

export const ToolOkResponseSchema = z.object({
  status: z.literal('OK'),
  tool: z.enum(BUSINESS_TOOL_NAMES),
  data: z.unknown(),
});

export const ToolNotFoundResponseSchema = z.object({
  status: z.literal('NOT_FOUND'),
  tool: z.enum(BUSINESS_TOOL_NAMES),
  message: z.string(),
});

export const ToolValidationErrorResponseSchema = z.object({
  status: z.literal('VALIDATION_ERROR'),
  tool: z.string(),
  message: z.string(),
  issues: z.array(z.unknown()).default([]),
});

export const BusinessToolResponseSchema = z.discriminatedUnion('status', [
  ToolOkResponseSchema,
  ToolNotFoundResponseSchema,
  ToolValidationErrorResponseSchema,
]);

export type BusinessToolResponse = z.infer<typeof BusinessToolResponseSchema>;