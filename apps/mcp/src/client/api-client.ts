import {
  BusinessToolResponseSchema,
  type BusinessToolName,
  type BusinessToolResponse,
} from '@estateflow/contracts';

import { env } from '../config/env.js';

const MCP_API_KEY_HEADER = 'x-mcp-api-key';

export class EstateflowApiClient {
  constructor(
    private readonly baseUrl = env.ESTATEFLOW_API_URL,
    private readonly apiKey = env.MCP_LOOKUP_API_KEY,
  ) {}

  async executeBusinessTool(
    tool: BusinessToolName,
    args: Record<string, unknown>,
  ): Promise<BusinessToolResponse> {
    if (!this.apiKey) {
      return {
        status: 'VALIDATION_ERROR',
        tool,
        message:
          'MCP_LOOKUP_API_KEY is not configured. Set the same secret on the API and MCP server.',
        issues: [],
      };
    }

    const url = new URL(`/mcp/tools/${encodeURIComponent(tool)}`, this.baseUrl);
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [MCP_API_KEY_HEADER]: this.apiKey,
        },
        body: JSON.stringify({ arguments: args }),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Network error';
      return {
        status: 'VALIDATION_ERROR',
        tool,
        message: `Failed to reach EstateFlow API at ${this.baseUrl}: ${message}`,
        issues: [],
      };
    }

    const text = await response.text();
    let body: unknown;
    try {
      body = text.length > 0 ? JSON.parse(text) : {};
    } catch {
      return {
        status: 'VALIDATION_ERROR',
        tool,
        message: `API returned non-JSON (HTTP ${response.status})`,
        issues: [{ raw: text.slice(0, 500) }],
      };
    }

    const parsed = BusinessToolResponseSchema.safeParse(body);
    if (parsed.success) {
      return parsed.data;
    }

    if (!response.ok) {
      return {
        status: 'VALIDATION_ERROR',
        tool,
        message: `API error HTTP ${response.status}`,
        issues: parsed.error.issues,
      };
    }

    return {
      status: 'VALIDATION_ERROR',
      tool,
      message: 'API response did not match expected business tool shape',
      issues: parsed.error.issues,
    };
  }
}