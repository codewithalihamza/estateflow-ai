import { FORBIDDEN_TOOL_ARG_PATTERNS } from '@estateflow/contracts';

export function toolArgumentsContainSqlInjection(value: unknown): boolean {
  const strings = collectStrings(value);
  return strings.some((s) => FORBIDDEN_TOOL_ARG_PATTERNS.some((pattern) => pattern.test(s)));
}

function collectStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (value && typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).flatMap(collectStrings);
  }
  return [];
}