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
});

export const env = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  API_PORT: process.env.API_PORT,
  API_HOST: process.env.API_HOST,
  CORS_ORIGIN: process.env.CORS_ORIGIN,
  API_PUBLIC_URL: process.env.API_PUBLIC_URL,
  UPLOAD_DIR: process.env.UPLOAD_DIR,
  DEFAULT_STAFF_USER_ID: process.env.DEFAULT_STAFF_USER_ID,
});

/** API runtime config (also used by inbox uploads and file URLs). */
export const apiEnv = env;