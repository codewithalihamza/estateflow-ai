---
name: one-inbox-workflow
description: >-
  End-to-end One Inbox take-home workflow: unified inbox, text/audio/image ingestion,
  six department routing, structured records, and staff review, edit, clarification,
  approval, and rejection. Use when implementing or extending inbox intake, drafts,
  departmental workflows, or staff-facing approval flows across web and API.
---

# One Inbox Workflow (Take-Home MVP)

Implements the **One Inbox** demonstration: one place where inbound real-estate communications become **department-scoped drafts** that staff control before anything permanent is written. This is a **3-day take-home**, not a full ERP—keep flows narrow, reuse existing monorepo layout, and extend working code instead of replacing it.

Authoritative conventions: `README.md` and `.cursor/rules/*.mdc` (there is no `AGENTS.md` in this repo).

## When to use this skill

- Unified inbox list and detail views (all channels in one queue)
- Ingesting **text**, **audio/voice**, and **image** messages (plus bank SMS/email where already modeled)
- Routing work to the **six departments** with correct RBAC
- Creating and updating **structured records** as `StaffDraft.extracted` (JSONB-friendly)
- Staff **review**, **edit**, **clarification**, **approve**, and **reject** flows
- Scoping features to MVP depth—avoid new modules or services without a clear assignment need

## Step-by-step workflow

### Step 1 — Confirm scope (MVP bar)

1. Read `README.md` for the intended user journey: intake → classify → extract → lookup → draft → staff approval.
2. Map the change to existing paths: `apps/web`, `apps/api`, `packages/contracts`—do not add packages unless unavoidable.
3. If a requirement sounds like production ERP (full CRM, billing, inventory), **defer or stub** with sample data and drafts only.
4. Prefer extending NestJS feature modules and Next.js routes already present over greenfield layers.

### Step 2 — Contracts first

1. Add or extend Zod schemas in `packages/contracts` (`inbox.ts`, `api.ts`, `departments.ts`) for any new HTTP or UI fields.
2. Reuse `InboundChannelSchema`, `InboundMessageSchema`, `StaffDraftSchema`, and `DepartmentSchema`—never duplicate types in apps.
3. Run `pnpm --filter @estateflow/contracts build` before consumers compile.

### Step 3 — Unified inbox ingestion

Support the assignment channels at minimum: **text**, **audio/voice**, **image**.

| Channel | MVP approach |
|---------|----------------|
| Text | Store raw body; optional `rawPreview` for lists |
| Voice / audio | Accept upload or transcript reference; preserve original artifact metadata |
| Image | Validate type/size; store file metadata; OCR/transcript is **untrusted input** for AI downstream |

Rules from `06-security.mdc`:

- Validate every upload (type, size) on the server.
- Do not trust OCR or model text as ground truth without staff review.
- Preserve **original message content** alongside any normalized preview.

Wire ingestion through **thin API controllers** → **services** (`03-backend.mdc`). Persist with Prisma per `04-database.mdc`; use JSONB for flexible draft payloads only.

### Step 4 — Department workflows (six only)

Departments are fixed (`packages/contracts/src/departments.ts`):

1. Sales  
2. Finance  
3. Recovery  
4. Customer Service and Complaints  
5. Marketing and Leads  
6. File Transfer and Possession  

For each inbound item:

1. Classify to **exactly one** department or leave in **clarification** state (no seventh bucket).
2. Attach classification metadata to `InboundMessage.classification` when known.
3. Enforce **server-side** department and role checks on draft access and approvals—never trust department from the client alone.

Department-specific **structured record** shapes live in `StaffDraft.extracted` as validated JSON (schema per department in contracts or nested Zod objects parsed at API boundary).

### Step 5 — Draft lifecycle (staff-owned outcomes)

Allowed states: `pending_approval` | `approved` | `rejected` (`StaffDraftSchema`).

| Action | Who | Rules |
|--------|-----|--------|
| Create draft from AI | Service account / pipeline | Status `pending_approval` only |
| Edit extracted fields | Authenticated staff (department RBAC) | Audit sensitive edits |
| Request clarification | Staff or system flag | No permanent business writes |
| Approve | Authorized staff | Transactional permanent write per module design |
| Reject | Authorized staff | No permanent write; retain audit trail |

- **AI never approves**—approval HTTP routes are staff-guarded (`02-frontend.mdc`, `05-ai-agent.mdc`).
- Use **transactions** for approve paths that create permanent records (`03-backend.mdc`).
- Log audits for approve, reject, and material draft edits (`06-security.mdc`).

### Step 6 — Staff UI (Next.js)

Follow `02-frontend.mdc` and the `frontend-dashboard` skill patterns:

1. Inbox list: channel, department, status, received time.
2. Detail: original content, classification, extracted draft form (React Hook Form + Zod).
3. Actions: save edits, send clarification, approve, reject—**all via backend API**.
4. Server Components for data fetch; Client Components only for forms and dialogs.

### Step 7 — API surface

Extend existing NestJS modules (`nestjs-module-builder` skill):

- List/filter inbox messages.
- Get message + linked draft(s).
- Patch draft `extracted` / `summary` (staff only).
- Approve / reject with idempotency and duplicate protection.
- Return responses validated against `@estateflow/contracts` response schemas.

### Step 8 — Handoffs to other assignment skills

| Need | Skill |
|------|--------|
| LLM classify/extract/clarify | `ai-agent-extraction` |
| MCP lookup tools, eval fixtures, security tests | `mcp-and-testing` |
| DB tables/migrations | `supabase-database` |
| Cross-app implementation order | `architecture-planner` |

### Step 9 — Completion gate

Before declaring the workflow done:

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

Report **actual** command output; do not claim pass without running.

## Required project conventions

From `00-project.mdc` and related rules:

- **TypeScript** across the Turbo monorepo.
- **Next.js App Router** (`apps/web`), **NestJS** feature modules (`apps/api`).
- **Supabase PostgreSQL + Prisma**; **Zod** at boundaries via `@estateflow/contracts`.
- **Thin controllers**, business logic in **services**.
- **MCP tools** call approved backend services—no parallel business logic in MCP.
- **3-day MVP**: simplest correct path; no new libraries without clear reason.
- **Do not overwrite working code**—extend and patch in place.
- Never commit `.env`, secrets, or service keys.

## Validation and testing requirements

From `07-testing.mdc` (inbox/workflow relevance):

- [ ] Unit tests for inbox/draft/approval **services** (state transitions, RBAC).
- [ ] API integration tests for critical paths: create draft → edit → approve/reject.
- [ ] **All six departments** represented in tests or fixtures.
- [ ] **English** and **Roman Urdu** samples in inbox/AI integration tests where text is processed.
- [ ] **Incomplete** and **conflicting** messages produce clarification or draft flags—not silent success.
- [ ] **Unauthorized approvals** → 403; **duplicate approval** → conflict/idempotent behavior.
- [ ] **File upload validation** for audio/image ingestion.
- [ ] Prompt injection cases covered in AI pipeline tests (see `ai-agent-extraction`).

Cross-reference `test-engineer` skill for Vitest layout and Turbo build order.

## Common mistakes to avoid

| Mistake | Instead |
|---------|---------|
| Browser calls Supabase to approve records | Staff actions through NestJS API only |
| Permanent records on AI extract | Draft `pending_approval` until staff approves |
| New department enum value | Clarification or pick one of six |
| Duplicated inbox types in `apps/web` | Import from `@estateflow/contracts` |
| Building full ERP modules | Draft + sample lookup + approval demo |
| Replacing working modules | Incremental extension |

## Reference

- `README.md` — product summary and run commands
- `packages/contracts/src/inbox.ts`, `departments.ts`, `api.ts`
- `.cursor/rules/00-project.mdc` through `07-testing.mdc`