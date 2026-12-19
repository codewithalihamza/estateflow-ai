import { describe, expect, it } from 'vitest';

import { READONLY_BUSINESS_TOOL_ALLOWLIST } from './security';

describe('agent security contracts', () => {
  it('exposes a fixed read-only business tool allowlist', () => {
    expect(READONLY_BUSINESS_TOOL_ALLOWLIST).toContain('search_plot');
    expect(READONLY_BUSINESS_TOOL_ALLOWLIST).toContain('get_payment_history');
    expect(READONLY_BUSINESS_TOOL_ALLOWLIST).not.toContain('execute_sql' as never);
  });
});