import path from 'node:path';
import { config } from 'dotenv';

/** Monorepo root `.env` (shared with web, db, MCP). */
config({ path: path.resolve(__dirname, '../../../.env') });