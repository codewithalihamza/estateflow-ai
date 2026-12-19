/** Shared read-only tool metadata for LLM function calling (OpenAI + Gemini). */

export type BusinessToolDeclaration = {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
    additionalProperties?: boolean;
  };
};

export const READONLY_BUSINESS_TOOL_DECLARATIONS: BusinessToolDeclaration[] = [
  {
    name: 'search_plot',
    description:
      'Search plots by partial code (read-only). Use before get_plot_details when code is uncertain.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 10 },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_plot_details',
    description: 'Read-only plot details by exact code (owner/customer/dealer summaries).',
    parameters: {
      type: 'object',
      properties: { plotCode: { type: 'string' } },
      required: ['plotCode'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_owner',
    description: 'Read-only owner by UUID from plot details.',
    parameters: {
      type: 'object',
      properties: { ownerId: { type: 'string', format: 'uuid' } },
      required: ['ownerId'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_dealer',
    description: 'Search dealers by name or agency (read-only).',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 10 },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_installment_dues',
    description: 'Read-only outstanding installments for a plot code.',
    parameters: {
      type: 'object',
      properties: { plotCode: { type: 'string' } },
      required: ['plotCode'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_payment_history',
    description: 'Read-only recorded payments for a plot code.',
    parameters: {
      type: 'object',
      properties: { plotCode: { type: 'string' } },
      required: ['plotCode'],
      additionalProperties: false,
    },
  },
];