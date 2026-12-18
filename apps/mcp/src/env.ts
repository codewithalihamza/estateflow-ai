import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MCP_SERVER_NAME: z.string().min(1).default('estateflow-mcp'),
});

export const env = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  MCP_SERVER_NAME: process.env.MCP_SERVER_NAME,
});