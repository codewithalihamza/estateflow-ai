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

## Setup

```bash
cd estateflow-ai
pnpm install
cp .env.example .env
# Edit .env if needed
```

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

## Verify the workspace

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm test
```