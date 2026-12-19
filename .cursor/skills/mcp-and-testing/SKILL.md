---
name: mcp-and-testing
description: >-
  One Inbox MCP server work: business lookup tools (plots, owners, dealers, dues),
  sample seed data, expected-result test cases, extraction accuracy evaluation, and
  integration plus security tests. Use when extending apps/mcp, wiring tools to the API,
  authoring eval fixtures, or validating MCP and inbox workflows end-to-end.
---

# MCP and Testing (One Inbox Take-Home)

Delivers the **demonstration MCP surface** and **evidence-backed tests** for the One Inbox assignment: read-only business lookups, realistic sample data, and eval cases that prove classification/extraction behavior. MCP is a **thin adapter** over NestJS—not a second source of business truth (`00-project.mdc`).

Authoritative conventions: `README.md` and `.cursor/rules/*.mdc` (no `AGENTS.md`).

## When to use this skill

- Implementing or extending `apps/mcp` (stdio MCP server)
- **Business lookup tools**: plots, owners, dealers, dues
- **Sample data** for demos and tests (dev/seed—not fabricated production claims)
- **Expected-result** fixtures for AI accuracy evaluation
- **Integration tests** (API + MCP tool paths + inbox flows)
- **Security tests**: authz, injection, upload validation, approval integrity

## Step-by-step workflow

### Step 1 — Architecture: MCP calls approved backend

```
Cursor / Agent → apps/mcp (tools) → apps/api (services) → Prisma / sample store
```

Rules:

1. Implement business lookups once in **NestJS services** (`apps/api`).
2. Expose HTTP (or internal) endpoints the MCP server calls with validated env (`apps/mcp/src/env.ts`).
3. MCP tool handlers: validate inputs (JSON Schema + Zod where shared), map responses to tool text/JSON, **no duplicated Prisma** in MCP unless the repo already establishes a shared client pattern.
4. Never embed Supabase **service role** or secrets in MCP config committed to git.

Current baseline: `apps/mcp/src/index.ts` registers tools via `@modelcontextprotocol/sdk`—extend `ListTools` / `CallTool` handlers in place.

### Step 2 — Required read-only tools (assignment)

Register tools with clear descriptions and strict `inputSchema` (`additionalProperties: false`):

| Tool | Purpose | Write policy |
|------|---------|--------------|
| `lookup_plot` (or equivalent) | Resolve plot by id/code/reference | Read-only |
| `lookup_owner` | Owner by id or linked plot | Read-only |
| `lookup_dealer` | Dealer by id or name key | Read-only |
| `lookup_dues` | Outstanding dues for plot/owner | Read-only |

Optional existing tool: `list_departments` for routing demos.

Each tool:

1. Validates arguments.
2. Calls the approved API/service.
3. Returns structured JSON text for the model—IDs and fields **only** from backend data.
4. On miss, returns explicit empty/not-found—never synthetic records.

Wire the **same** lookups for in-process agent tool calling in `apps/api` (`ai-agent-extraction` skill).

### Step 3 — Sample data

Goal: credible demo without building a full ERP.

1. Add **seed data** via Prisma seed or documented JSON fixtures aligned with six departments (`supabase-database` skill).
2. Include at least:
   - A small set of plots with stable ids/codes
   - Linked owners and one dealer
   - Dues rows for finance/recovery scenarios
3. Reference the same ids in **eval fixtures** so expected results are reproducible.
4. Label data as dev/sample in code comments only where non-obvious—do not present seeds as live production data in docs.

### Step 4 — Expected-result test cases

Author fixtures as data files or Vitest tables colocated with agent/MCP tests:

```typescript
// Pattern: explicit expected department and key extracted fields
{ input: '...', expectDepartment: 'finance', expectFields: { ... }, expectFlags: ['missing_plot'] }
```

Cover (`07-testing.mdc`):

| Category | Minimum |
|----------|---------|
| Departments | At least one positive case per six departments |
| Locales | English + Roman Urdu |
| Quality | Incomplete + conflicting messages |
| Security | Prompt injection strings in `input` |
| Tools | Cases where lookup should/should not be called |

Store **expected results** next to inputs so evaluators can diff failures quickly.

### Step 5 — Accuracy evaluation

1. Run classification/extraction against fixtures (mock LLM or recorded responses for CI stability when appropriate).
2. Score: department match, required field presence, correct missing/conflict flags, no hallucinated lookup ids.
3. Document command and summary in PR or task notes—**attach real test output**.
4. Avoid flaky live-LLM gates in CI unless documented; prefer deterministic parser tests on golden model outputs.

### Step 6 — MCP package tests

Location: `apps/mcp` with **Vitest** (match existing package scripts).

- Unit-test tool routing: unknown tool → error; valid args → shaped response.
- Mock API HTTP when calling backend from MCP.
- Assert tools are read-only (no approve/create handlers registered).

```bash
pnpm --filter @estateflow/mcp test
pnpm --filter @estateflow/mcp build
```

### Step 7 — Integration tests (critical workflows)

In `apps/api` (and optionally web):

1. Ingest message → pipeline produces `pending_approval` draft.
2. Staff approve/reject with auth guards (Nest testing module).
3. **Unauthorized approval** → 403.
4. **Duplicate approval** → conflict or idempotent per service design.
5. **File upload validation** on image/audio ingestion endpoints.
6. MCP tool invoked through service layer returns same data as HTTP lookup.

Use `@estateflow/contracts` Zod schemas to assert response bodies.

### Step 8 — Security tests

From `06-security.mdc` and `07-testing.mdc`:

- Prompt injection fixtures do not widen tool allowlists or change draft status to approved.
- RBAC: wrong department cannot approve another department’s draft.
- Upload: reject oversize and wrong MIME types.
- Audit logging invoked on approve/reject (assert call or log sink in unit tests).

Cross-use `security-reviewer` skill for pre-merge review when changes touch auth or approvals.

### Step 9 — Completion gate

From repo root:

```bash
pnpm install
pnpm --filter @estateflow/contracts build
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

Report **actual** results for each command run. Never claim tests passed without execution.

## Required project conventions

- **TypeScript** MCP server in `apps/mcp`; shared types from `@estateflow/contracts`.
- **MCP tools must call approved backend services**—no shadow databases in MCP.
- **Vitest** across `apps/mcp`, `apps/api`, `packages/contracts`; Turbo orchestrates from root.
- **3-day MVP**: minimal tool set (four lookups + departments list); avoid plugin ecosystems.
- **Do not overwrite working code**—extend `index.ts` tool registry and API modules incrementally.
- Never commit `.env` or API keys; validate MCP env with Zod (`env.ts` pattern).

## Validation and testing requirements

Checklist mapping to `07-testing.mdc`:

- [ ] Unit tests for business services backing lookups.
- [ ] API integration tests for inbox → draft → approval paths.
- [ ] **All six departments** in eval or integration fixtures.
- [ ] **English** and **Roman Urdu** cases.
- [ ] **Incomplete** and **conflicting** messages in eval set.
- [ ] **Prompt injection** cases in eval set.
- [ ] **Unauthorized approvals** and **duplicate approvals** tested.
- [ ] **File upload validation** tested where ingestion accepts files.
- [ ] MCP tool tests for argument validation and read-only behavior.
- [ ] Documented **expected results** for accuracy demos.

## Common mistakes to avoid

| Mistake | Instead |
|---------|---------|
| Business logic only in MCP | Services in API; MCP as adapter |
| Writable MCP tools | Read-only lookups only for models |
| Random UUIDs in expected results | Stable seed ids in fixtures |
| Live LLM-only tests in CI | Golden outputs + parser tests |
| Fabricated test pass claims | Paste real `pnpm test` output |
| Second copy of Zod types in MCP | Import from contracts |
| Building full ERP seed | Small coherent plot/owner/dealer/dues set |

## Reference

- `apps/mcp/src/index.ts`, `apps/mcp/src/env.ts`
- `README.md` — run MCP via `pnpm --filter @estateflow/mcp dev`
- `.cursor/rules/00-project.mdc`, `06-security.mdc`, `07-testing.mdc`
- `.cursor/skills/test-engineer/SKILL.md` — Vitest matrix and layers
- `.cursor/skills/ai-agent-extraction/SKILL.md` — tool allowlist and eval expectations
- `.cursor/skills/one-inbox-workflow/SKILL.md` — staff approval and inbox flows