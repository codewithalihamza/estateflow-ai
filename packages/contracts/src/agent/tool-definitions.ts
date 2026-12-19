/** Shared read-only tool metadata for LLM function calling and MCP `inputSchema`. */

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
      'Search plots by partial plot code (read-only). Use before get_plot_details when the exact code is uncertain.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Partial or full plot code substring' },
        limit: { type: 'integer', minimum: 1, maximum: 10, description: 'Max matches (default 5)' },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_plot_details',
    description:
      'Read-only plot details by exact plot code, including linked owner, customer, and dealer summaries.',
    parameters: {
      type: 'object',
      properties: {
        plotCode: { type: 'string', description: 'Exact plot code, e.g. A-118' },
      },
      required: ['plotCode'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_owner',
    description: 'Read-only owner profile by UUID (from get_plot_details). Includes linked plot codes.',
    parameters: {
      type: 'object',
      properties: {
        ownerId: { type: 'string', format: 'uuid', description: 'Owner UUID' },
      },
      required: ['ownerId'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_dealer',
    description: 'Search dealers by agency or contact name (read-only).',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Name or agency substring' },
        limit: { type: 'integer', minimum: 1, maximum: 10, description: 'Max matches (default 5)' },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_installment_dues',
    description: 'Read-only outstanding installment schedule and total for a plot code.',
    parameters: {
      type: 'object',
      properties: {
        plotCode: { type: 'string', description: 'Exact plot code' },
      },
      required: ['plotCode'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_payment_history',
    description: 'Read-only recorded payments for a plot code.',
    parameters: {
      type: 'object',
      properties: {
        plotCode: { type: 'string', description: 'Exact plot code' },
      },
      required: ['plotCode'],
      additionalProperties: false,
    },
  },
];