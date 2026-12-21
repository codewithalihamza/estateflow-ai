import { describe, expect, it, vi } from 'vitest';

import { EstateflowApiClient } from '../client/api-client.js';
import { callRegisteredTool, isBusinessToolName, listRegisteredTools } from './index.js';

describe('MCP tool registry', () => {
  it('registers six read-only business lookups and list_departments', () => {
    const names = listRegisteredTools().map((t) => t.name);
    expect(names).toContain('search_plot');
    expect(names).toContain('get_payment_history');
    expect(names).toContain('list_departments');
    expect(names).not.toContain('approve_draft');
    expect(names.filter((n) => n !== 'list_departments')).toHaveLength(6);
  });

  it('rejects unknown tools', async () => {
    const api = new EstateflowApiClient('http://localhost:3001', 'local-dev-mcp-lookup-key');
    const result = await callRegisteredTool(api, 'approve_draft', {});
    expect(result.isError).toBe(true);
    expect(result.response?.status).toBe('VALIDATION_ERROR');
  });

  it('validates Zod args before calling API', async () => {
    const api = new EstateflowApiClient('http://localhost:3001', 'local-dev-mcp-lookup-key');
    const spy = vi.spyOn(api, 'executeBusinessTool');
    const result = await callRegisteredTool(api, 'get_owner', { ownerId: 'not-uuid' });
    expect(result.isError).toBe(true);
    expect(spy).not.toHaveBeenCalled();
  });

  it('isBusinessToolName matches contract allowlist', () => {
    expect(isBusinessToolName('search_plot')).toBe(true);
    expect(isBusinessToolName('execute_sql')).toBe(false);
  });
});