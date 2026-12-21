# EstateFlow AI

Intelligent real-estate inbox: text, voice notes, images, bank SMS, and email are classified into six departments, structured data is extracted, business records are checked, and drafts are created for staff approval.

## Monorepo layout

| Path | Description |
|------|-------------|
| `apps/web` | Next.js (App Router) staff-facing UI |
| `apps/api` | NestJS HTTP API |
| `apps/mcp` | TypeScript MCP server (stdio) |
| `packages/contracts` | Shared Zod schemas and API types |
| `packages/db` | Prisma schema, migrations, seeds, business lookups |

### App source layout

**`apps/api/src`** — feature modules + shared config:

```text
config/          # env (Zod)
app/             # AppModule, health
auth/            # staff context / RBAC
lookup/          # REST business lookups
files/           # local upload serving
storage/         # Supabase / disk attachments
inbox/           # queue, drafts, approvals, processor
  media/         # voice/OCR ingestion
  validation/    # upload MIME/size checks
agent/           # extraction orchestration + business tools
  runners/       # OpenAI, Gemini, fixture
  guards/        # output + tool-arg safety
  eval/          # accuracy dataset + eval runner
mcp/             # MCP HTTP bridge for tools
```

**`apps/web/src`** — App Router + UI:

```text
app/             # routes ((staff) inbox, queue, review)
components/
  layout/        # shell, nav
  inbox/         # list, compose, draft review
config/          # public env
lib/             # API client, labels, formatters
```

**`apps/mcp/src`** — stdio MCP server:

```text
config/          # API URL + MCP key
client/          # Nest API HTTP client
tools/           # tool registry + handlers
index.ts         # server entry
```

### Departments

1. Sales  
2. Finance  
3. Recovery  
4. Customer Service and Complaints  
5. Marketing and Leads  
6. File Transfer and Possession  

## Prerequisites

- **Node.js** 20+
- **pnpm** 9+ (`corepack enable` then `corepack prepare pnpm@9.15.2 --activate`)
- **Docker** (optional) — [docs/docker.md](docs/docker.md) for Compose-based local demo

## Setup

```bash
cd estateflow-ai
pnpm install
cp .env.example .env
# Edit .env if needed
```

### Docker Compose (hosted Supabase)

```bash
cp docker-compose.env.example .env   # if you have not created .env yet
# Set DATABASE_URL and DIRECT_URL to your Supabase project

docker compose --profile setup run --rm migrate
docker compose up -d --build

curl http://localhost:3001/health
# Web UI: http://localhost:3000
```

Details: [docs/docker.md](docs/docker.md).

Build shared contracts (required before running apps that import `@estateflow/contracts`):

```bash
pnpm --filter @estateflow/contracts build
```

## Scripts (root)

| Command | Description |
|---------|-------------|
| `pnpm dev` | Run all apps in dev mode (Turbo) |
| `pnpm build` | Production build all packages |
| `pnpm lint` | ESLint across the workspace |
| `pnpm typecheck` | TypeScript check all packages |
| `pnpm test` | Run tests |
| `pnpm format` | Prettier write |
| `pnpm format:check` | Prettier check |

## Run apps independently

```bash
# Web — http://localhost:3000
pnpm --filter @estateflow/web dev

# API — http://localhost:3001
pnpm --filter @estateflow/api dev

# MCP (stdio; for Cursor/Claude desktop MCP config)
pnpm --filter @estateflow/mcp dev
```

After building MCP:

```bash
pnpm --filter @estateflow/mcp build
pnpm --filter @estateflow/mcp start
```

### MCP business lookups

The MCP server exposes **read-only** tools that proxy to the NestJS `BusinessToolsService` (same logic as the One Inbox agent). No approval or write tools are registered.

| Tool | Purpose |
|------|---------|
| `search_plot` | Search plots by partial code |
| `get_plot_details` | Plot, owner, customer, dealer summaries |
| `get_owner` | Owner by UUID |
| `search_dealer` | Dealer search |
| `get_installment_dues` | Outstanding installments |
| `get_payment_history` | Recorded payments |
| `list_departments` | Six routing departments (local) |

**Auth:** Set `MCP_LOOKUP_API_KEY` (min 16 chars) on **both** the API and MCP process. In non-production, if unset, both apps use `local-dev-mcp-lookup-key`. The MCP client sends `x-mcp-api-key` on `POST /mcp/tools/:tool`.

**Environment** (root `.env`):

```bash
ESTATEFLOW_API_URL=http://localhost:3001
MCP_LOOKUP_API_KEY=local-dev-mcp-lookup-key
```

**Demo** (API running, DB seeded):

```bash
pnpm --filter @estateflow/mcp demo
```

**Cursor MCP config** (example — adjust path):

```json
{
  "mcpServers": {
    "estateflow": {
      "command": "pnpm",
      "args": ["--filter", "@estateflow/mcp", "start"],
      "cwd": "/path/to/estateflow-ai",
      "env": {
        "ESTATEFLOW_API_URL": "http://localhost:3001",
        "MCP_LOOKUP_API_KEY": "local-dev-mcp-lookup-key"
      }
    }
  }
}
```

Use the MCP inspector or Cursor chat to call tools (e.g. `search_plot` with `{ "query": "A-118" }`, then `get_plot_details` with `{ "plotCode": "A-118" }`).

## Environment variables

Copy `.env.example` to `.env` at the repo root. Each app validates its own variables with Zod (`apps/*/src/env.ts`). Shared names are documented in `.env.example`.

Database (Supabase): set `DATABASE_URL` (pooler, port 6543) and `DIRECT_URL` (port 5432 for migrations). Then:

```bash
pnpm db:migrate
pnpm db:seed
```

Lookup API (after seed): `GET /lookups/plots/A-118`, `GET /lookups/dues/plot/B-117`, etc.

## TypeScript and packages

- Base config: `tsconfig.base.json`
- Project references: root `tsconfig.json`
- Import shared types only from `@estateflow/contracts` — do not duplicate interfaces in apps.

## One Inbox evaluation (12-case dataset)

Dataset: `apps/api/src/agent/eval/one-inbox-eval-dataset.fixtures.ts` (five assignment originals + seven additional scenarios).

Run against seeded Supabase data with the deterministic fixture-runner pipeline (default) and write a markdown report:

```bash
pnpm --filter @estateflow/api eval:one-inbox
# report: apps/api/eval-reports/one-inbox-eval-latest.md
```

Use live Gemini/OpenAI instead of the fixture-runner (requires API keys; results need manual review):

```bash
EVAL_USE_LIVE_LLM=true pnpm --filter @estateflow/api eval:one-inbox
```

Vitest (loads root `.env`, needs `DATABASE_URL`):

```bash
pnpm --filter @estateflow/api exec vitest run src/agent/one-inbox-eval.test.ts
```

## Verify the workspace

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm test
```