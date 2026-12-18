---
name: frontend-dashboard
description: >-
  Builds the EstateFlow AI Next.js staff dashboard: inbox lists, draft review forms,
  approval actions via backend APIs, status indicators, and responsive accessible UI.
  Use when implementing or changing apps/web pages, components, forms, or data fetching
  for inbox and staff workflows.
---

# Frontend Dashboard (EstateFlow AI)

Implements **`apps/web`** using Next.js App Router, Tailwind CSS, shadcn/ui, React Hook Form, and Zod. Staff-facing UI must not bypass backend authorization or approve permanent records in the browser.

## When to use this skill

- Inbox views for channels: text, voice, image, bank SMS, email
- Department routing labels and confidence display
- Draft review forms with extracted fields editing before approval
- Status indicators: `pending_approval`, `approved`, `rejected`
- Responsive layouts for desktop-first staff workflows
- Wiring to `NEXT_PUBLIC_API_URL` backend

## Required inputs

| Input | Description |
|-------|-------------|
| **Route map** | App Router paths under `apps/web/src/app/` |
| **API endpoints** | Backed by `@estateflow/contracts` response schemas |
| **User interactions** | Read-only vs actions requiring Client Components |
| **Auth model** | Supabase SSR cookie session (when implemented) |
| **Department labels** | Use `DEPARTMENT_LABELS` from contracts |

## Expected outputs

1. App Router pages and layouts
2. Reusable components (lists, badges, review forms, dialogs)
3. Server-side data fetching where possible; client islands for forms/buttons
4. Zod-validated form schemas (aligned with contracts)
5. Accessible markup (labels, buttons, dialogs)
6. Vitest/component tests where behavior is non-trivial

## Execution workflow

### Step 1 — Read contracts and API shapes

Import from `@estateflow/contracts`:

- `departments`, `DEPARTMENT_LABELS`, `Department`
- `InboundMessage`, `InboundMessageSchema`
- `StaffDraft`, `StaffDraftSchema`
- `InboxListResponseSchema`, `DraftListResponseSchema` from `api.ts`

Parse API JSON with Zod on the server after fetch when feasible.

### Step 2 — Plan routes (App Router)

Suggested structure (adjust to feature):

```text
apps/web/src/app/
  layout.tsx
  page.tsx                    # landing / overview
  inbox/
    page.tsx                  # message list
    [id]/page.tsx             # message detail + drafts
  drafts/
    page.tsx                  # pending approvals queue
    [id]/page.tsx             # review form
```

Use Server Components for list/detail reads by default.

### Step 3 — Data fetching

- Fetch from `process.env.NEXT_PUBLIC_API_URL` (see `.env.example`)
- Server Components: `fetch` with caching tags appropriate to inbox freshness
- Never call Supabase service role from web
- **All business writes** (approve, reject, edit draft fields) → POST/PATCH to `apps/api`

Per `02-frontend.mdc`: do not let the browser directly approve permanent records.

### Step 4 — Inbox UI

Display per `InboundMessage`:

- Channel badge (`InboundChannelSchema`)
- `receivedAt` (localized formatting)
- `rawPreview` with truncation; link to full detail
- Optional `classification.department` + confidence (progress bar or badge)

Filter/group by department using six known ids only.

### Step 5 — Review forms

Use **React Hook Form + Zod**:

- Client Component wrapper `use client` only around the form
- Schema mirrors draft `extracted` fields for the department (compose from shared Zod pieces in contracts when available)
- Show AI uncertainty flags prominently (missing/conflicting) when present in `extracted`
- Submit sends payload to API; server re-validates

### Step 6 — Status indicators

Map `StaffDraft.status`:

| Status | UI treatment |
|--------|----------------|
| `pending_approval` | Warning/neutral badge; primary actions: approve / reject |
| `approved` | Success badge; read-only |
| `rejected` | Destructive/muted badge; read-only |

Disable approve when API errors or loading; show API error messages safely.

### Step 7 — shadcn/ui and Tailwind

- Use shadcn/ui primitives (Button, Card, Table, Dialog, Form, Badge)
- Responsive: tables → stacked cards on small breakpoints
- Maintain contrast and focus rings for accessibility

### Step 8 — Supabase SSR auth (when added)

Per frontend rules:

- Cookie-based Supabase SSR clients for session
- No secret keys in client bundles
- Protected routes via middleware or server session checks
- Pass access token to API via server action or `Authorization` header from server-side fetch only

### Step 9 — Testing

`apps/web` uses Vitest (`vitest run --passWithNoTests` until tests exist).

Add tests for:

- Zod form schema edge cases
- Components that format department labels and statuses
- Optional React Testing Library flows for review submit

### Step 10 — Verification

```bash
pnpm --filter @estateflow/web typecheck
pnpm --filter @estateflow/web test
pnpm --filter @estateflow/web build
```

Report actual results.

## Project-specific coding standards

From `.cursor/rules/02-frontend.mdc` and `00-project.mdc`:

- Next.js App Router; Server Components default
- Client Components only for interactivity
- Tailwind + shadcn/ui
- React Hook Form + Zod for forms
- Accessible labels, buttons, dialogs
- Reusable components without over-engineering
- Import types from `@estateflow/contracts` only
- Never expose secret/service credentials

**Existing reference:** `apps/web/src/app/page.tsx` lists departments using `DEPARTMENT_LABELS`.

## Validation and testing requirements

- [ ] API responses validated with contract Zod schemas where parsed
- [ ] Approve/reject flows hit backend only
- [ ] Keyboard and screen-reader usable form controls
- [ ] Responsive layout checked at mobile and desktop widths
- [ ] `pnpm typecheck`, `test`, `build` executed; results reported

Cross-cutting cases (departments, Roman Urdu previews) covered in collaboration with `test-engineer` skill.

## Common mistakes to avoid

| Mistake | Instead |
|---------|---------|
| Approving via Supabase client update | Call NestJS approval endpoint |
| Duplicating `Department` union in web | Import `Department` from contracts |
| Entire page `use client` | Server fetch + small client islands |
| Skipping Zod on API JSON | `safeParse` and error UI |
| Hard-coded department display names | `DEPARTMENT_LABELS[id]` |
| Secret env in `NEXT_PUBLIC_*` | Public prefix only for API URL |
| Inline styles only (MVP page excepted) | Tailwind + shadcn for new UI |
| Fabricating inbox data in UI demos | Fetch API or clearly labeled fixtures in tests only |

## Reference

- `.cursor/rules/02-frontend.mdc`, `01-typescript.mdc`
- `packages/contracts/src/inbox.ts`, `departments.ts`, `api.ts`
- `apps/web/src/app/page.tsx`
- `.env.example` — `NEXT_PUBLIC_API_URL`