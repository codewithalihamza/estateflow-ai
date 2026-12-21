import {
  BusinessToolArgsSchemas,
  BUSINESS_TOOL_NAMES,
  DEPARTMENT_LABELS,
  departments,
  READONLY_BUSINESS_TOOL_DECLARATIONS,
  type BusinessToolName,
  type BusinessToolResponse,
} from '@estateflow/contracts';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';

import type { EstateflowApiClient } from '../client/api-client.js';

const BUSINESS_TOOL_SET = new Set<string>(BUSINESS_TOOL_NAMES);

export function listRegisteredTools(): Tool[] {
  const businessTools: Tool[] = READONLY_BUSINESS_TOOL_DECLARATIONS.map((decl) => ({
    name: decl.name,
    description: decl.description,
    inputSchema: {
      type: 'object' as const,
      properties: decl.parameters.properties as Record<string, object>,
      required: decl.parameters.required,
      additionalProperties: decl.parameters.additionalProperties ?? false,
    },
  }));

  return [
    ...businessTools,
    {
      name: 'list_departments',
      description:
        'List EstateFlow One Inbox routing departments for inbound real-estate communications (read-only).',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
    },
  ];
}

export function isBusinessToolName(name: string): name is BusinessToolName {
  return BUSINESS_TOOL_SET.has(name);
}

export async function callRegisteredTool(
  api: EstateflowApiClient,
  name: string,
  rawArgs: unknown,
): Promise<{ response: BusinessToolResponse | null; departmentsText?: string; isError: boolean }> {
  if (name === 'list_departments') {
    const lines = departments.map((id) => `- ${DEPARTMENT_LABELS[id]} (\`${id}\`)`);
    return {
      response: null,
      departmentsText: ['EstateFlow departments:', ...lines].join('\n'),
      isError: false,
    };
  }

  if (!isBusinessToolName(name)) {
    return {
      response: {
        status: 'VALIDATION_ERROR',
        tool: name,
        message: `Unknown tool: ${name}`,
        issues: [],
      },
      isError: true,
    };
  }

  const schema = BusinessToolArgsSchemas[name];
  const parsed = schema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      response: {
        status: 'VALIDATION_ERROR',
        tool: name,
        message: 'Invalid tool arguments',
        issues: parsed.error.issues,
      },
      isError: true,
    };
  }

  const response = await api.executeBusinessTool(name, parsed.data as Record<string, unknown>);
  const isError = response.status === 'VALIDATION_ERROR';
  return { response, isError };
}

export function formatToolResult(
  result: Awaited<ReturnType<typeof callRegisteredTool>>,
): string {
  if (result.departmentsText) {
    return result.departmentsText;
  }
  if (result.response) {
    return JSON.stringify(result.response, null, 2);
  }
  return JSON.stringify({ status: 'VALIDATION_ERROR', message: 'Empty tool result' });
}