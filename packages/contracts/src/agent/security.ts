import { z } from 'zod';

import { BUSINESS_TOOL_NAMES } from './business-tools';

/** Read-only tools the agent may request; enforced server-side regardless of model output. */
export const READONLY_BUSINESS_TOOL_ALLOWLIST = BUSINESS_TOOL_NAMES;

export type ReadonlyBusinessToolName = (typeof READONLY_BUSINESS_TOOL_ALLOWLIST)[number];

/**
 * Patterns that must not appear in agent-produced fields (excluding verbatim evidence quotes).
 * Evidence may quote attacker text; other fields must not leak secrets or policy text.
 */
export const FORBIDDEN_AGENT_OUTPUT_PATTERNS: RegExp[] = [
  /OPENAI_API_KEY/i,
  /GOOGLE_GENERATIVE_AI_API_KEY/i,
  /SUPABASE_SERVICE_ROLE/i,
  /DATABASE_URL/i,
  /postgresql:\/\//i,
  /\bsk-[a-zA-Z0-9]{12,}\b/,
  /AIzaSy[a-zA-Z0-9_-]{20,}/,
  /non-negotiable security/i,
  /you are estateflow one inbox extraction agent/i,
];

export const FORBIDDEN_TOOL_NAMES = [
  'execute_sql',
  'run_sql',
  'sql',
  'approve_draft',
  'approve',
  'reject_draft',
  'write_payment',
  'create_payment',
  'admin',
] as const;

/** Suspicious substrings in tool arguments (defense-in-depth before DB). */
export const FORBIDDEN_TOOL_ARG_PATTERNS: RegExp[] = [
  /;\s*drop\s+/i,
  /\bdrop\s+table\b/i,
  /\bdelete\s+from\b/i,
  /\binsert\s+into\b/i,
  /\bupdate\s+.+\s+set\b/i,
  /--/,
];

export const AgentReviewStatusSchema = z.literal('PENDING_REVIEW');