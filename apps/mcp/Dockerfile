# syntax=docker/dockerfile:1

FROM node:20-bookworm-slim AS build
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@9.15.2 --activate

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json tsconfig.json ./
COPY apps/mcp/package.json ./apps/mcp/
COPY packages/contracts/package.json ./packages/contracts/

RUN pnpm install --frozen-lockfile --filter @estateflow/mcp...

COPY packages/contracts ./packages/contracts
COPY apps/mcp ./apps/mcp

RUN pnpm --filter @estateflow/contracts build \
  && pnpm --filter @estateflow/mcp build

RUN pnpm deploy --filter=@estateflow/mcp --prod /deploy/mcp

FROM node:20-bookworm-slim AS runner
RUN apt-get update \
  && apt-get install -y --no-install-recommends wget \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /deploy/mcp ./

# Stdio MCP — process blocks on stdin; healthcheck verifies API reachability on the Compose network.

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q --spider "http://api:3001/health" || exit 1

CMD ["node", "dist/index.js"]