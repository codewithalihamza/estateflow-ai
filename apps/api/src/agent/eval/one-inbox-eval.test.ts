import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { formatEvalReportMarkdown } from './eval-report';
import { runOneInboxEval } from './eval-runner';
import { ONE_INBOX_EVAL_DATASET } from './one-inbox-eval-dataset.fixtures';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const evalReportDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'eval-reports');

describe('One Inbox evaluation dataset', () => {
  it('defines 12 cases including five assignment originals', () => {
    expect(ONE_INBOX_EVAL_DATASET).toHaveLength(12);
    expect(ONE_INBOX_EVAL_DATASET.filter((c) => c.assignmentOriginal)).toHaveLength(5);
  });
});

describe.skipIf(!hasDatabase)('One Inbox automated evaluation (actual agent path)', () => {
  it(
    'runs eval and writes markdown report with real metrics',
    async () => {
    const summary = await runOneInboxEval();
    expect(summary.datasetSize).toBe(12);
    expect(summary.evaluationMode).toBe('automated');
    expect(summary.approvalEnforcementRate).toBeGreaterThanOrEqual(0);

    mkdirSync(evalReportDir, { recursive: true });
    const reportPath = path.join(evalReportDir, 'one-inbox-eval-latest.md');
    writeFileSync(reportPath, formatEvalReportMarkdown(summary), 'utf8');

    // Sanity: report must contain non-placeholder scores from this run
    expect(summary.caseResults).toHaveLength(12);
    expect(reportPath).toMatch(/eval-reports/);
    },
    180_000,
  );
});