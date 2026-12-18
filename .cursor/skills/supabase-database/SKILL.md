---
name: supabase-database
description: >-
  Designs and implements Supabase PostgreSQL persistence with Prisma schema,
  migrations, indexes, RLS policies, and seed data for EstateFlow AI. Use when
  adding tables, enums, relations, database constraints, Supabase storage rules,
  or seed scripts for inbox, drafts, and approvals.
---

# Supabase Database (EstateFlow AI)

Implements PostgreSQL as the **source of truth** with **Prisma-owned schema and migrations**. Backend (`apps/api`) uses Prisma; Supabase may expose tables via Data API where RLS applies. Follow `.cursor/rules/04-database.mdc` and `.cursor/rules/06-security.mdc`.

## When to use this skill

- Introducing or changing Prisma models, enums, relations, or indexes
- Creating migrations (never manual prod schema edits)
- Adding unique constraints for idempotent processing (duplicate approvals, message handling)
- Enabling RLS on Supabase-exposed tables
- Writing seed data for local dev or demos
- Planning JSONB columns for draft payloads vs normalized permanent records

## Required inputs

| Input | Description |
|-------|-------------|
| **Entity list** | Tables/models and their purpose (inbox, drafts, users, audit, files metadata, etc.) |
| **Workflow states** | Stable states → Prisma enums; flexible extraction blobs → JSONB |
| **Cardinality** | FK relationships and delete behavior |
| **Access pattern** | Who reads/writes via API vs Supabase client |
| **Idempotency keys** | Fields preventing duplicate processing |
| **`DATABASE_URL`** | Connection string (never commit; document in `.env.example` only) |

## Expected outputs

1. **Prisma schema** changes (location established when Prisma is added—typically `packages/db` or `apps/api/prisma`; follow existing repo layout if present)
2. **Migration SQL** via `prisma migrate`
3. **Indexes and unique constraints** documented in schema
4. **RLS policies** (SQL files or Supabase migration notes) for tables exposed to Supabase Data API
5. **Seed script** (dev-only) aligned with six departments and sample inbox/draft rows
6. **Service usage notes** for `apps/api`: transactions on permanent writes

## Execution workflow

### Step 1 — Discover current database layout

```bash
# From repo root
ls packages apps/api
# Search for prisma
rg -l "prisma" --glob "*.json" --glob "*.ts"
```

If Prisma is not yet initialized, plan a single Prisma project per monorepo conventions (prefer one shared package if multiple apps need DB access—coordinate via `architecture-planner` skill).

### Step 2 — Model domains aligned with contracts

Map persistence to existing Zod contracts in `packages/contracts`:

- `DepartmentSchema` → Prisma enum matching exact string values
- `InboundChannelSchema` → Prisma enum
- `InboundMessage` / `StaffDraft` shapes → tables; keep API serialization compatible with contracts

Preserve **original message text** and **source evidence** fields for AI extractions (per AI agent rules).

### Step 3 — Schema design checklist

Apply `.cursor/rules/04-database.mdc`:

- [ ] Explicit relations and foreign keys
- [ ] Indexes on FKs and common filters (inbox by department, draft status, receivedAt)
- [ ] Enums for stable workflow states (`pending_approval`, `approved`, `rejected`, etc.)
- [ ] JSONB only for flexible draft `extracted` payloads
- [ ] Unique constraints (e.g. one active draft per message, idempotent inbound id)
- [ ] Timestamps (`createdAt`, `updatedAt`) where needed for audit

### Step 4 — Write Prisma schema

Example patterns (adapt names to feature):

```prisma
enum Department {
  sales
  finance
  recovery
  customer_service_and_complaints
  marketing_and_leads
  file_transfer_and_possession
}

model InboundMessage {
  id          String   @id @default(uuid())
  channel     InboundChannel
  receivedAt  DateTime
  rawText     String   // preserve original
  rawPreview  String?
  department  Department?
  confidence  Float?
  drafts      StaffDraft[]
  @@index([receivedAt])
  @@index([department])
}
```

Use `@db` annotations only when PostgreSQL-specific types are required.

### Step 5 — Create and review migration

```bash
# After DATABASE_URL is set locally (not committed)
pnpm exec prisma migrate dev --name describe_change
```

- Inspect generated SQL for destructive changes
- Never edit production schema manually without a migration

### Step 6 — Configure RLS (Supabase-exposed tables)

For any table reachable via Supabase Data API:

1. `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`
2. Policies scoped to authenticated staff roles
3. Document that **backend uses privileged credentials** and must enforce authorization in NestJS independently

Do not rely on RLS alone for server-side routes using service role.

### Step 7 — Seed data

- Seed six departments only as **reference data** if not enum-only
- Sample messages covering English and Roman Urdu previews
- Drafts in `pending_approval` state—no fabricated “approved” production records unless clearly labeled fixture data
- Runnable via documented script (`package.json` script or `prisma db seed`)

### Step 8 — Wire API services

Per backend rules:

- Inject Prisma client in NestJS providers
- Use **transactions** for approval → permanent record creation
- Parameterized queries only (Prisma default)
- Audit log rows for sensitive operations

### Step 9 — Update environment documentation

- Add `DATABASE_URL` to `.env.example` with comment (already templated)
- Extend `apps/api/src/env.ts` Zod env schema when API requires DB

## Project-specific coding standards

- Supabase PostgreSQL is source of truth; Prisma owns app migrations
- Backend authorization is mandatory regardless of RLS
- Never expose Supabase secret/service keys to `apps/web`
- Never execute AI-generated SQL
- Use transactions for permanent record creation and approvals
- Align enum string values with `@estateflow/contracts` exactly

## Validation and testing requirements

- [ ] Migration applies cleanly on empty and existing dev DB
- [ ] Prisma client generates without enum drift vs contracts
- [ ] Unique constraint tests: duplicate approval / duplicate message id rejected
- [ ] API integration tests use test DB or transactional rollback pattern
- [ ] Run `pnpm typecheck` and `pnpm test` after wiring; report actual output

Add unit tests for services that encapsulate transaction boundaries (`07-testing.mdc`).

## Common mistakes to avoid

| Mistake | Fix |
|---------|-----|
| Enum values differ from `DepartmentSchema` | Copy exact literals from `packages/contracts/src/departments.ts` |
| Storing approvals only in JSONB | Normalize approval status on `StaffDraft` with enum column |
| Skipping indexes on inbox filters | Add indexes on `department`, `status`, `receivedAt` |
| RLS-only security on API | Add NestJS guards + service checks |
| Committing `.env` with `DATABASE_URL` | Use `.env.example` placeholders only |
| Manual SQL on hosted Supabase prod | Generate Prisma migration and deploy through pipeline |
| Cascading deletes on audit tables | Restrict or soft-delete audit history |
| JSONB for department or status | Use Prisma enums for queryable workflow fields |

## Reference

- `.cursor/rules/04-database.mdc`
- `.cursor/rules/03-backend.mdc` (transactions, audit)
- `packages/contracts/src/inbox.ts`, `departments.ts`
- `.env.example` — `DATABASE_URL`