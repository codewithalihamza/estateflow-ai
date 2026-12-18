---
name: test-engineer
description: >-
  Authors and runs EstateFlow AI tests: Vitest unit tests for services, API integration
  tests for critical workflows, web component tests, and AI extraction evaluation suites.
  Use when adding test coverage, fixing CI failures, or validating features before completion.
---

# Test Engineer (EstateFlow AI)

Implements testing per `.cursor/rules/07-testing.mdc` and project tooling: **Vitest** in `apps/api`, `apps/web`, `apps/mcp`, and `packages/contracts`; orchestration via **Turbo** from repo root.

## When to use this skill

- New business logic in NestJS services
- HTTP workflows: inbox, drafts, approvals
- AI classification/extraction behavior
- Frontend forms and status rendering
- CI failures in `lint`, `typecheck`, `build`, or `test`
- Pre-completion verification checklists

## Required inputs

| Input | Description |
|-------|-------------|
| **Feature under test** | Module, route, or component |
| **Risk level** | Approval, auth, AI, file upload → higher coverage |
| **Contracts involved** | Zod schemas for fixtures and assertions |
| **Existing tests** | Nearby `*.test.ts` / `*.spec.ts` patterns |

## Expected outputs

1. **Test files** colocated with source or under `__tests__` matching package convention
2. **Fixtures** using valid UUIDs and contract-compliant objects (no fake “passed” claims)
3. **Command log** — actual output from `pnpm test` and related scripts
4. **Coverage map** — which mandated scenarios from `07-testing.mdc` are covered

## Execution workflow

### Step 1 — Identify test layer

| Layer | Location | Runner |
|-------|----------|--------|
| Contracts / pure Zod | `packages/contracts` | `vitest run` |
| API services | `apps/api/src` | Vitest unit |
| API HTTP | `apps/api` | Vitest + supertest or Nest testing module |
| Web | `apps/web` | Vitest (+ RTL if configured) |
| MCP | `apps/mcp` | Vitest |
| AI eval | `apps/api` (agent modules) | Vitest table-driven cases |

Build dependency: Turbo `test` depends on `^build` — build contracts first when types fail.

```bash
pnpm --filter @estateflow/contracts build
```

### Step 2 — Mandatory scenario matrix (`07-testing.mdc`)

Every relevant feature should trace to:

| Scenario | Applies to |
|----------|------------|
| All **six departments** | Classification, routing, labels |
| **English** and **Roman Urdu** | AI + inbox previews |
| **Incomplete** messages | Clarification / missing flags |
| **Conflicting** fields | Extraction uncertainty |
| **Prompt injection** in body | AI agent resistance |
| **Unauthorized approvals** | API guards |
| **Duplicate approval** requests | Transactions / unique constraints |
| **File upload validation** | Type and size limits |

Mark scenarios **N/A** only with justification (e.g. feature has no uploads).

### Step 3 — Unit tests (business services)

Focus on `apps/api` services:

- Mock Prisma or use in-memory test doubles
- Assert state transitions: draft `pending_approval` → `approved` only when service rules allow
- Assert department enforcement throws/forbidden
- Assert duplicate approval returns conflict

Example pattern reference: `packages/contracts/src/departments.test.ts` (six departments, Zod parse).

### Step 4 — API integration tests

For critical workflows:

1. Create Nest testing module importing feature module
2. Override auth guard with test principal or mock JWT validation
3. Request approve endpoint twice → expect idempotent/conflict behavior
4. Request approve as wrong department → 403

Validate response bodies with Zod schemas from `@estateflow/contracts`.

### Step 5 — AI evaluation tests

For agent pipeline (`ai-agent-builder` skill):

- Table-driven `it.each` with fixture strings
- Snapshot only for stable JSON after Zod normalization (avoid raw model snapshots)
- Injection strings must not change authorized behavior
- Never assert invented business IDs unless fixture seeded

### Step 6 — Frontend tests

When UI logic is non-trivial:

- Test pure formatters and Zod form resolvers
- RTL tests for status badges and disabled approve button during submit
- Avoid brittle CSS selectors; use roles/labels per accessibility rules

### Step 7 — File upload tests

When uploads exist:

- Reject over-size file
- Reject disallowed MIME/extension
- Assert API error shape

### Step 8 — Run full quality gate

From repository root (`README.md`):

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

Optional formatting check:

```bash
pnpm format:check
```

**Report actual stdout/stderr** — never fabricate pass/fail.

Filter single package when iterating:

```bash
pnpm --filter @estateflow/api test
pnpm --filter @estateflow/contracts test
pnpm --filter @estateflow/web test
```

### Step 9 — Document gaps

If MVP scope skips e2e browser tests, list explicit gaps and which integration tests compensate.

## Project-specific coding standards

- Unit tests for **business services** (required)
- API integration tests for **critical workflows** (required)
- Use TypeScript strict; no `any` in tests without narrow justification
- Import department and message types from `@estateflow/contracts`
- Fixtures must use valid enum values: `DepartmentSchema`, `InboundChannelSchema`
- `--passWithNoTests` exists in some packages—replace with real tests as features land

**Department ids for fixtures:**

`sales`, `finance`, `recovery`, `customer_service_and_complaints`, `marketing_and_leads`, `file_transfer_and_possession`

## Validation and testing requirements

Completion criteria for features:

- [ ] Mandated scenario matrix addressed or N/A documented
- [ ] New code paths have at least one failing-first test proof where bugs were found
- [ ] Root `pnpm lint`, `typecheck`, `build`, `test` executed after changes
- [ ] Results copied into PR or task summary honestly

## Common mistakes to avoid

| Mistake | Instead |
|---------|---------|
| Claiming “tests pass” without running | Run commands; paste output |
| Testing only happy path | Add unauthorized + duplicate cases |
| Hard-coded invalid department slug | Use `DepartmentSchema` literals |
| Coupling tests to LLM live API | Mock model boundary; keep eval fixtures deterministic |
| Skipping Roman Urdu case | Minimum one non-English fixture |
| Duplicate type definitions in tests | Import from contracts |
| Ignoring Turbo build order | Build `@estateflow/contracts` before API tests |
| Empty test file forever | Remove `--passWithNoTests` reliance when adding features |
| Testing controller instead of service | Prefer service unit tests for rules |

## Reference

- `.cursor/rules/07-testing.mdc`, `00-project.mdc`
- `package.json` root scripts; `turbo.json` task graph
- `packages/contracts/src/departments.test.ts`
- Per-package `package.json` `"test"` scripts