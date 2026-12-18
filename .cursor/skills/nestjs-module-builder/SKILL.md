---
name: nestjs-module-builder
description: >-
  Builds NestJS feature modules for EstateFlow AI with thin controllers, Zod-validated
  DTOs, services, auth guards, Prisma access, audit logging, and Vitest tests. Use when
  adding or changing apps/api endpoints, approval workflows, inbox APIs, or backend
  business logic.
---

# NestJS Module Builder (EstateFlow AI)

Implements **`apps/api`** features using modular NestJS patterns from `.cursor/rules/03-backend.mdc` and shared contracts from `@estateflow/contracts`.

## When to use this skill

- Adding REST endpoints (inbox, drafts, approvals, health extensions)
- Implementing business logic for classification results, drafts, or staff actions
- Wiring Supabase JWT verification and RBAC/department guards
- Integrating Prisma transactions for approvals
- Writing unit and API integration tests with Vitest

## Required inputs

| Input | Description |
|-------|-------------|
| **Feature name** | e.g. `inbox`, `drafts`, `approvals` |
| **HTTP contract** | Methods, paths, request/response shapes (must exist or be added in contracts first) |
| **Authorization** | Roles and department scope per route |
| **Persistence** | Prisma models involved |
| **Side effects** | Audit logs, file metadata, outbound notifications |

## Expected outputs

1. Feature folder under `apps/api/src/<feature>/` (or consistent existing pattern)
2. `*.module.ts`, `*.controller.ts`, `*.service.ts`
3. DTOs / pipes using **Zod** validation at boundaries
4. Guards for authentication and department access
5. Service unit tests (`*.spec.ts` or `*.test.ts`)
6. API integration tests for critical paths
7. Module registered in `app.module.ts` (or dynamic imports root)

## Execution workflow

### Step 1 — Contract-first

1. Add or update Zod schemas in `packages/contracts/src/`
2. Export types from `packages/contracts/src/index.ts`
3. `pnpm --filter @estateflow/contracts build`

Controllers and services import types/schemas from `@estateflow/contracts` only.

### Step 2 — Scaffold the feature module

```text
apps/api/src/<feature>/
  <feature>.module.ts
  <feature>.controller.ts
  <feature>.service.ts
  dto/           # optional: Zod schemas wrapping contract types
  <feature>.service.spec.ts
  <feature>.controller.integration.spec.ts  # if using HTTP test harness
```

Register in `AppModule` imports array.

### Step 3 — Controller (HTTP only)

Per backend rules:

- Map routes, status codes, and param extraction
- Delegate all logic to service
- Apply guards at class or method level
- No Prisma in controllers

Follow existing style in `apps/api/src/app.controller.ts` (minimal handlers).

### Step 4 — DTO validation with Zod

At external boundaries:

- Parse `body`, `query`, `params` with Zod schemas derived from contracts
- On failure: return 400 with safe error message (no internal leakage)
- Use `unknown` at edge, narrow after parse (`01-typescript.mdc`)

Never trust `userId`, `role`, or `approvalStatus` from request body—derive from token + DB.

### Step 5 — Service (business logic)

Implement in services:

- Prisma queries (parameterized)
- **Transactions** when approval creates permanent records
- Idempotency checks (unique constraints)
- Audit log writes for sensitive actions
- Mapping DB entities to contract-shaped responses

Keep functions small and testable.

### Step 6 — Authentication and authorization

1. Verify **Supabase access token** on protected routes
2. Enforce **RBAC** and **department access** server-side
3. Reject cross-department actions unless role permits
4. Log authorization failures appropriately (no sensitive token data)

### Step 7 — Error handling

- Use NestJS HTTP exceptions with consistent shapes
- Handle Prisma unique violation → conflict response for duplicate approvals
- Never swallow errors; avoid `@ts-ignore`

### Step 8 — Environment

Extend `apps/api/src/env.ts` Zod schema when adding config; mirror variables in `.env.example`.

### Step 9 — Tests (Vitest)

`apps/api/package.json` uses `vitest run`.

**Unit tests** (`<feature>.service.spec.ts`):

- Mock Prisma client
- Cover happy path, validation failures, unauthorized department, duplicate approval

**Integration tests** (critical workflows):

- Boot app module (or supertest against `main.ts`)
- Hit real routes with mocked auth context
- Assert response matches Zod response schema from contracts

### Step 10 — Verification

From repo root:

```bash
pnpm --filter @estateflow/api typecheck
pnpm --filter @estateflow/api test
pnpm lint
```

Report actual command output before claiming completion.

## Project-specific coding standards

From `.cursor/rules/03-backend.mdc` and `00-project.mdc`:

- Feature-based NestJS modules
- Controllers: HTTP only; services: business logic
- Zod at external boundaries; shared shapes in `@estateflow/contracts`
- Prisma for all DB access
- Transactions for approvals and permanent writes
- Audit logs for important actions
- AI must not approve via API without staff authority checks

**Existing API patterns:**

- Health and departments: `app.controller.ts`, `app.service.ts`
- Port/host/CORS: `apps/api/src/env.ts`, `.env.example`

## Validation and testing requirements

Mandatory test themes (`07-testing.mdc`):

- [ ] Unauthorized approvals rejected
- [ ] Duplicate approval requests handled
- [ ] Department enforcement on draft/inbox operations
- [ ] Unit tests for service business rules
- [ ] Integration tests for at least one critical workflow per feature
- [ ] `pnpm typecheck`, `pnpm test` run and results reported

## Common mistakes to avoid

| Mistake | Instead |
|---------|---------|
| Business logic in controller | Move to service; keep controller thin |
| Duplicate `Department` type in API | Import from `@estateflow/contracts` |
| Trusting body for `status: approved` | Server determines transitions from auth + state machine |
| Non-transactional approve + insert | Wrap in Prisma `$transaction` |
| Returning raw Prisma models | Map to contract Zod-inferred types |
| Skipping audit on approve/reject | Append audit row in same transaction when required |
| Direct Supabase service role from controller | Use Prisma + server-side auth |
| No test for duplicate approval | Assert unique constraint / 409 handling |
| Adding deps without justification | Use NestJS built-ins and existing stack |

## Reference

- `.cursor/rules/03-backend.mdc`, `01-typescript.mdc`, `06-security.mdc`
- `packages/contracts/src/api.ts`, `inbox.ts`
- `apps/api/src/main.ts`, `env.ts`