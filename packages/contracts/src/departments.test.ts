import { describe, expect, it } from 'vitest';

import { DEPARTMENT_LABELS, DepartmentSchema, departments } from './departments';

describe('departments', () => {
  it('defines six departments', () => {
    expect(departments).toHaveLength(6);
  });

  it('parses valid department ids', () => {
    expect(DepartmentSchema.parse('sales')).toBe('sales');
  });

  it('has a label for every department', () => {
    for (const id of departments) {
      expect(DEPARTMENT_LABELS[id].length).toBeGreaterThan(0);
    }
  });
});