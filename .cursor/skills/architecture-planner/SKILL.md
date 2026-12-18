---
name: architecture-planner
description: >-
  Plans EstateFlow AI monorepo modules, package dependencies, shared contracts,
  API boundaries, and safe implementation order. Use when scoping a feature,
  designing cross-app changes, adding packages, splitting work across web/api/mcp,
  or when the user asks for architecture, module layout, or implementation sequence.
---

# Architecture Planner (EstateFlow AI)

Plans how new capabilities fit the **Turbo monorepo** without duplicating types or bypassing approval workflows. Authoritative conventions live in `README.md` and `.cursor/rules/*.mdc` (there is no `AGENTS.md` in this repo—use those sources only).

## When to use this skill

- Starting a new feature that touches **web**, **api**, **mcp**, or **contracts**
- Deciding where code belongs (`apps/*` vs `packages/*`)
- Ordering work so shared Zod contracts land before consumers
- Mapping inbound message → classification → extraction → draft → staff approval
- Reviewing whether a change respects the **3-day MVP** simplicity bar

## Required inputs

| Input | Description |
|-------|-------------|
| **Feature goal** | User-facing outcome in one paragraph |
| **Affected departments** | Zero or more of the six `DepartmentSchema` values |
| **Data flows** | Who writes what (AI draft vs staff approval vs permanent record) |
| **Auth surface** | Public, authenticated staff, or service-only |
| **Existing touchpoints** | Files or modules already involved (if known) |

If inputs are missing, infer from `README.md` and ask only for blockers (e.g. approval authority).

## Expected outputs

Deliver a short **architecture brief** containing:

1. **Module map** — packages and NestJS/Next modules to add or extend
2. **Dependency graph** — `packages/contracts` → `apps/api` / `apps/web` / `apps/mcp`
3. **Interface list** — Zod schemas and HTTP/MCP endpoints (names only; schemas defined in contracts)
4. **Sequence** — ordered implementation steps with explicit build order (`contracts` build before apps)
5. **Risks** — security, RLS bypass via backend credentials, AI-only-drafts rule
6. **Test footprint** — which rule-mandated test categories apply

Use this template:

```markdown
## Architecture brief: [feature name]

### Goal
...

### Monorepo touchpoints
- packages/contracts: ...
- apps/api: ...
- apps/web: ...
- apps/mcp: ... (if any)

### Contracts (add/change in @estateflow/contracts)
- Schema: ...
- API response: ...

### Implementation sequence
1. ...
2. ...

### Authorization & approvals
- Who can call which endpoint
- Draft vs permanent writes

### Testing scope
- Unit: ...
- Integration: ...
- AI eval: ...

### Out of scope (MVP)
...
```

## Execution workflow

### Step 1 — Anchor in repo layout

Confirm paths from `README.md`:

| Path | Role |
|------|------|
| `apps/web` | Next.js App Router staff UI |
| `apps/api` | NestJS HTTP API |
| `apps/mcp` | MCP server (stdio); tools call **approved backend services** |
| `packages/contracts` | Shared Zod schemas and API types |

**Rule:** Import shared types only from `@estateflow/contracts`. Never duplicate interfaces in apps.

### Step 2 — Classify the feature layer

For each capability, assign a **primary owner**:

| Concern | Owner |
|---------|--------|
| HTTP routes, auth guards, transactions | `apps/api` (feature NestJS module) |
| UI, forms, inbox presentation | `apps/web` |
| Agent-facing tools | `apps/mcp` → HTTP to `apps/api` |
| Request/response shapes, enums, departments | `packages/contracts` |

Business logic stays in **services**, not controllers or React components.

### Step 3 — Model the workflow state machine

EstateFlow inbound processing (conceptual):

```text
InboundMessage → (classify) → optional clarification
              → (extract) → StaffDraft (pending_approval)
              → staff review → approve/reject
              → approved path only → permanent business writes (transactional)
```

Plan explicit states using enums in Prisma/contracts where stable; use JSONB only for flexible **draft payloads** (per database rules).

### Step 4 — Define contract-first interfaces

Before coding apps:

1. Extend or add Zod schemas under `packages/contracts/src/`
2. Export from `packages/contracts/src/index.ts`
3. Run `pnpm --filter @estateflow/contracts build`
4. Consume typed schemas in API DTO validation and web fetch parsing

Align with existing patterns: `departments.ts`, `inbox.ts`, `api.ts`.

### Step 5 — Plan NestJS module boundaries

Per backend rules, each domain feature gets:

- `*.module.ts` — imports providers only needed for the feature
- `*.controller.ts` — HTTP mapping, no business rules
- `*.service.ts` — business logic, Prisma, transactions
- DTOs validated with Zod at boundaries
- Guards for Supabase token verification and RBAC/department checks

### Step 6 — Plan frontend routes and data fetching

Per frontend rules:

- App Router routes under `apps/web/src/app/`
- Server Components by default; Client Components only for interactivity
- All **business writes** via authorized `apps/api` endpoints (not direct Supabase approval writes)

### Step 7 — Plan MCP exposure (if applicable)

MCP tools must **not** embed business logic or DB access. They call the same approved API surface as the web app.

### Step 8 — Sequence implementation

Default order:

1. `packages/contracts` (schemas + tests)
2. Database: Prisma schema/migrations if persistence is required (`supabase-database` skill)
3. `apps/api` module + integration tests
4. `apps/web` UI
5. `apps/mcp` tools (thin wrappers)
6. Root verification: `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test`

### Step 9 — Document deliberate exclusions

List what is **not** built yet to protect MVP scope (per project rules: simple, maintainable solutions).

## Project-specific coding standards

From `.cursor/rules/00-project.mdc` and related rules:

- TypeScript everywhere; strict mode; no duplicated shared types
- Zod for validation and shared contracts
- NestJS modular API; thin controllers
- Next.js App Router; Tailwind + shadcn/ui; RHF + Zod for forms
- Supabase PostgreSQL + Prisma; backend enforces auth even if RLS exists
- AI creates **drafts only**; never approves or commits permanent records
- MCP tools call approved backend services only
- Do not add libraries without clear justification

**Departments** (classification targets)—use `DepartmentSchema` from contracts:

`sales`, `finance`, `recovery`, `customer_service_and_complaints`, `marketing_and_leads`, `file_transfer_and_possession`

**Inbound channels** (existing contract): `text`, `voice_note`, `image`, `bank_sms`, `email`

## Validation and testing requirements

Before marking planning complete for implementation handoff:

- [ ] Every external input has a Zod schema in `packages/contracts`
- [ ] Draft vs approved permanent write paths are separated
- [ ] Authorization is defined per endpoint (role + department)
- [ ] Testing skill categories identified (six departments, EN + Roman Urdu, injection, approvals)
- [ ] No frontend exposure of Supabase service/secret keys planned

Implementation completion still requires running root scripts and reporting real results (`07-testing.mdc`).

## Common mistakes to avoid

| Mistake | Why it hurts | Instead |
|---------|----------------|---------|
| Defining types in `apps/web` or `apps/api` | Drift from single source of truth | Add to `@estateflow/contracts` |
| MCP tool queries Prisma directly | Bypasses auth and audit | Call NestJS API |
| Skipping `contracts` build in sequence | Apps fail typecheck at import | Build contracts first |
| Client-side permanent approvals | Violates frontend security rules | API + server auth only |
| One mega-module in API | Hard to test and review | Feature-based NestJS modules |
| JSONB for stable workflow states | Hard to query and enforce | Prisma enums + FKs |
| Inventing departments or channels | Breaks classification tests | Use existing Zod enums only |
| Planning AI to auto-approve | Violates AI agent rules | Staff approval gate only |
| Undocumented env vars | Apps fail Zod env validation | Update `.env.example` and `apps/*/src/env.ts` together |

## Reference

- `README.md` — monorepo layout and scripts
- `.cursor/rules/00-project.mdc` — global architecture
- `.cursor/rules/03-backend.mdc`, `02-frontend.mdc`, `04-database.mdc`, `05-ai-agent.mdc`