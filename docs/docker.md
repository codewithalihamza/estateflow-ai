# Docker Compose — One Inbox local demo

Runs **web**, **API**, and **MCP** in containers. PostgreSQL stays on your **hosted Supabase** project (`DATABASE_URL` / `DIRECT_URL` in `.env`) — Compose does not start a local database.

## Prerequisites

- Docker Desktop (or Docker Engine) + Compose v2
- Supabase project with connection strings in `.env`
- Repo root `.env` (never committed) — start from `docker-compose.env.example`:

```bash
cp docker-compose.env.example .env
# Edit .env: DATABASE_URL, DIRECT_URL, optional Supabase Storage / AI keys
```

## 1. Migrate and seed (hosted Supabase)

Uses `DIRECT_URL` for `prisma migrate deploy`, then idempotent seed:

```bash
docker compose --profile setup run --rm migrate
```

Equivalent without Docker:

```bash
pnpm db:migrate
pnpm db:seed
```

## 2. Build and start services

```bash
docker compose build
docker compose up -d
```

| Service | URL / access | Health |
|---------|----------------|--------|
| Web | http://localhost:3000 | `GET /` |
| API | http://localhost:3001/health | `{"status":"ok",...}` |
| MCP | stdio (`docker compose exec mcp node dist/index.js`) | Can reach `http://api:3001/health` |

Check status:

```bash
docker compose ps
docker compose logs -f api
curl -s http://localhost:3001/health
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/
```

## 3. MCP in Docker

Inside the Compose network, MCP calls the API at `http://api:3001` with `MCP_LOOKUP_API_KEY` (set in `.env` for both API and MCP).

From the host (Cursor / Claude Desktop), point at the image or run:

```json
{
  "mcpServers": {
    "estateflow": {
      "command": "docker",
      "args": ["compose", "-f", "/path/to/estateflow-ai/docker-compose.yml", "exec", "-T", "mcp", "node", "dist/index.js"],
      "env": { "MCP_LOOKUP_API_KEY": "local-dev-mcp-lookup-key" }
    }
  }
}
```

## 4. Stop

```bash
docker compose down
```

Volumes: `api-uploads` persists uploaded files for the API container.

## Environment notes

- `NEXT_PUBLIC_API_URL` must be reachable from **your browser** (`http://localhost:3001`), not the internal Docker hostname.
- `CORS_ORIGIN` should match the web origin (`http://localhost:3000`).
- Do not commit `.env`, `.env.local`, or real Supabase credentials.