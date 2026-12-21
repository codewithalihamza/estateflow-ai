#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { EstateflowApiClient } from './client/api-client.js';
import { env } from './config/env.js';
import {
  callRegisteredTool,
  formatToolResult,
  listRegisteredTools,
} from './tools/index.js';

const apiClient = new EstateflowApiClient();

const server = new Server(
  { name: env.MCP_SERVER_NAME, version: '0.1.0' },
  {
    capabilities: {
      tools: {},
    },
  },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: listRegisteredTools(),
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const result = await callRegisteredTool(apiClient, name, args);
  const text = formatToolResult(result);
  return {
    content: [{ type: 'text', text }],
    isError: result.isError,
  };
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});