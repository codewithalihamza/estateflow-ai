import { UnauthorizedException } from '@nestjs/common';
import { afterEach, describe, expect, it } from 'vitest';

import { prisma } from '@estateflow/db';

import { BusinessToolsService } from '../agent/business-tools.service';
import { apiEnv } from '../config/env';
import { McpLookupGuard } from './mcp-lookup.guard';
import { McpToolsController } from './mcp-tools.controller';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('McpToolsController', () => {
  const controller = new McpToolsController(new BusinessToolsService());

  it('returns A-118 from search_plot via BusinessToolsService', async () => {
    await prisma.$connect();
    const result = await controller.execute('search_plot', { arguments: { query: 'A-118' } });

    expect(result.status).toBe('OK');
    if (result.status === 'OK') {
      const data = result.data as { plots: { code: string }[] };
      expect(data.plots.some((p) => p.code === 'A-118')).toBe(true);
    }
  });

  it('rejects disallowed tool names such as approve_draft', async () => {
    const result = await controller.execute('approve_draft', { arguments: {} });
    expect(result.status).toBe('VALIDATION_ERROR');
  });
});

describe('McpLookupGuard', () => {
  const originalKey = apiEnv.MCP_LOOKUP_API_KEY;

  afterEach(() => {
    (apiEnv as { MCP_LOOKUP_API_KEY?: string }).MCP_LOOKUP_API_KEY = originalKey;
  });

  it('throws when API key header does not match', () => {
    (apiEnv as { MCP_LOOKUP_API_KEY?: string }).MCP_LOOKUP_API_KEY = 'expected-secret-key-12345';
    const guard = new McpLookupGuard();
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({
          header: (name: string) => (name === 'x-mcp-api-key' ? 'wrong' : undefined),
        }),
      }),
    } as Parameters<McpLookupGuard['canActivate']>[0];

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });
});