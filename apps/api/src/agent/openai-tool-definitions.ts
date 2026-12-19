import type OpenAI from 'openai';

export const READONLY_BUSINESS_TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'search_plot',
      description: 'Search plots by partial code (read-only). Use before get_plot_details when code is uncertain.',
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
  },
  {
    type: 'function',
    function: {
      name: 'get_plot_details',
      description: 'Read-only plot details by exact code (owner/customer/dealer summaries).',
      parameters: {
        type: 'object',
        properties: { plotCode: { type: 'string' } },
        required: ['plotCode'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_owner',
      description: 'Read-only owner by UUID from plot details.',
      parameters: {
        type: 'object',
        properties: { ownerId: { type: 'string', format: 'uuid' } },
        required: ['ownerId'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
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
  },
  {
    type: 'function',
    function: {
      name: 'get_installment_dues',
      description: 'Read-only outstanding installments for a plot code.',
      parameters: {
        type: 'object',
        properties: { plotCode: { type: 'string' } },
        required: ['plotCode'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_payment_history',
      description: 'Read-only recorded payments for a plot code.',
      parameters: {
        type: 'object',
        properties: { plotCode: { type: 'string' } },
        required: ['plotCode'],
        additionalProperties: false,
      },
    },
  },
];