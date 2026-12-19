import path from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(3001),
  API_HOST: z.string().default('0.0.0.0'),
  CORS_ORIGIN: z.string().url().default('http://localhost:3000'),
  API_PUBLIC_URL: z.string().url().default('http://localhost:3001'),
  UPLOAD_DIR: z.string().default(path.join(process.cwd(), 'uploads')),
  DEFAULT_STAFF_USER_ID: z
    .string()
    .uuid()
    .default('22222222-2222-4222-8222-222222222201'),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  AGENT_USE_OPENAI: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),
  GOOGLE_GENERATIVE_AI_MODEL: z.string().default('gemini-2.0-flash'),
  AGENT_USE_GEMINI: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  SUPABASE_URL: z.string().url().optional(),
  /** Supabase secret key (sb_secret_…) — server only; preferred over legacy service_role JWT. */
  SUPABASE_SECRET_KEY: z.string().optional(),
  /** Legacy JWT service_role key; used if SUPABASE_SECRET_KEY is unset. */
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  SUPABASE_INBOX_BUCKET: z.string().default('inbox-attachments'),
  SUPABASE_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().positive().default(3600),
  /** Supabase Storage S3-compatible API (Dashboard → Storage → S3 connection). */
  SUPABASE_STORAGE_S3_ENDPOINT: z.string().url().optional(),
  SUPABASE_STORAGE_S3_REGION: z.string().min(1).optional(),
  SUPABASE_STORAGE_S3_ACCESS_KEY_ID: z.string().optional(),
  SUPABASE_STORAGE_S3_SECRET_ACCESS_KEY: z.string().optional(),
  MEDIA_USE_FIXTURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  /** Shared secret for read-only MCP → API business lookups (never expose to browsers). */
  MCP_LOOKUP_API_KEY: z.string().min(16).optional(),
});

export const env = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  API_PORT: process.env.API_PORT,
  API_HOST: process.env.API_HOST,
  CORS_ORIGIN: process.env.CORS_ORIGIN,
  API_PUBLIC_URL: process.env.API_PUBLIC_URL,
  UPLOAD_DIR: process.env.UPLOAD_DIR,
  DEFAULT_STAFF_USER_ID: process.env.DEFAULT_STAFF_USER_ID,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  OPENAI_MODEL: process.env.OPENAI_MODEL,
  AGENT_USE_OPENAI: process.env.AGENT_USE_OPENAI,
  GOOGLE_GENERATIVE_AI_API_KEY: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  GOOGLE_GENERATIVE_AI_MODEL: process.env.GOOGLE_GENERATIVE_AI_MODEL,
  AGENT_USE_GEMINI: process.env.AGENT_USE_GEMINI,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_INBOX_BUCKET: process.env.SUPABASE_INBOX_BUCKET,
  SUPABASE_SIGNED_URL_TTL_SECONDS: process.env.SUPABASE_SIGNED_URL_TTL_SECONDS,
  SUPABASE_STORAGE_S3_ENDPOINT: process.env.SUPABASE_STORAGE_S3_ENDPOINT,
  SUPABASE_STORAGE_S3_REGION: process.env.SUPABASE_STORAGE_S3_REGION,
  SUPABASE_STORAGE_S3_ACCESS_KEY_ID: process.env.SUPABASE_STORAGE_S3_ACCESS_KEY_ID,
  SUPABASE_STORAGE_S3_SECRET_ACCESS_KEY: process.env.SUPABASE_STORAGE_S3_SECRET_ACCESS_KEY,
  MEDIA_USE_FIXTURE: process.env.MEDIA_USE_FIXTURE,
  MCP_LOOKUP_API_KEY: process.env.MCP_LOOKUP_API_KEY,
});

const parsed = env;
if (!parsed.MCP_LOOKUP_API_KEY && parsed.NODE_ENV !== 'production') {
  parsed.MCP_LOOKUP_API_KEY = 'local-dev-mcp-lookup-key';
}

/** Key used for Storage / admin API — never expose to browsers. */
const supabaseServerKey =
  parsed.SUPABASE_SECRET_KEY ?? parsed.SUPABASE_SERVICE_ROLE_KEY ?? undefined;

/** API runtime config (also used by inbox uploads and file URLs). */
export const apiEnv = {
  ...parsed,
  supabaseServerKey,
};