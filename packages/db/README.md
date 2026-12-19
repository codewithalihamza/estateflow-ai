# @estateflow/db

Prisma schema, migrations, and seeds for the One Inbox Supabase PostgreSQL database.

## Environment

Copy repo root `.env.example` to `.env` and set:

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Pooled connection (port **6543**, `?pgbouncer=true` for Prisma) |
| `DIRECT_URL` | Direct connection (port **5432**) for migrations |

## Commands (from repo root)

```bash
pnpm db:migrate    # apply pending migrations
pnpm db:seed       # idempotent sample data
pnpm --filter @estateflow/db build
pnpm --filter @estateflow/db test
```

## Sample plots

- **A-118** — Usman Tariq, 5 marla  
- **A-133** — complaint-related customer plot  
- **B-117** — Zubair Ahmed, three outstanding installments  

Lookup helpers live in `src/lookups.ts` (`lookupPlotByCode`, `lookupOwnerById`, `lookupDealerById`, `lookupDuesByPlotCode`).