import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MCP_SERVER_NAME: z.string().min(1).default('estateflow-mcp'),
  ESTATEFLOW_API_URL: z.string().url().default('http://localhost:3001'),
  MCP_LOOKUP_API_KEY: z.string().min(16).optional(),
});

const parsed = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  MCP_SERVER_NAME: process.env.MCP_SERVER_NAME,
  ESTATEFLOW_API_URL: process.env.ESTATEFLOW_API_URL,
  MCP_LOOKUP_API_KEY: process.env.MCP_LOOKUP_API_KEY,
});

if (!parsed.MCP_LOOKUP_API_KEY && parsed.NODE_ENV !== 'production') {
  parsed.MCP_LOOKUP_API_KEY = 'local-dev-mcp-lookup-key';
}

export const env = parsed;