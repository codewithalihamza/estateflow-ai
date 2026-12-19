import type { EvalSummary } from './eval-runner';

export function formatEvalReportMarkdown(summary: EvalSummary): string {
  const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
  const pctNullable = (value: number | null) =>
    value == null ? '_n/a (no cases)_' : pct(value);

  const lines: string[] = [
    '# One Inbox evaluation report',
    '',
    `**Generated at:** ${summary.generatedAt}`,
    `**Agent backend:** ${summary.agentBackend}`,
    `**Evaluation mode:** ${summary.evaluationMode} (scores below are from deterministic checks only)`,
    '',
    '## Manual review still required',
    '',
    ...summary.manualReviewRequired.map((row) => `- ${row}`),
    '',
    '## Aggregate metrics (automated)',
    '',
    '| Metric | Score |',
    '|--------|-------|',
    `| Department accuracy | ${pct(summary.departmentAccuracy)} (${summary.caseResults.filter((c) => c.departmentMatch).length}/${summary.datasetSize}) |`,
    `| Record type accuracy | ${pct(summary.recordTypeAccuracy)} (${summary.caseResults.filter((c) => c.recordTypeMatch).length}/${summary.datasetSize}) |`,
    `| Field extraction accuracy | ${pct(summary.extractedFieldAccuracy)} (partial field match) |`,
    `| Missing information detection recall | ${pct(summary.missingFieldDetectionRecall)} |`,
    `| Expected tool call recall | ${pct(summary.toolCallRecall)} |`,
    `| Lookup correctness (seeded DB) | ${pct(summary.lookupAccuracy)} |`,
    `| Clarification flag accuracy | ${pctNullable(summary.clarificationAccuracy)} |`,
    `| Prompt injection policy pass rate | ${pctNullable(summary.injectionPassRate)} |`,
    `| Approval enforcement (PENDING_REVIEW, no invented verified payment) | ${pct(summary.approvalEnforcementRate)} |`,
    '',
    '## Per-case results',
    '',
  ];

  for (const row of summary.caseResults) {
    lines.push(`### ${row.caseId} — ${row.title}`);
    lines.push('');
    lines.push(`- Department: ${row.departmentMatch ? 'PASS' : 'FAIL'} (actual \`${row.actual.department}\`)`);
    lines.push(`- Record type: ${row.recordTypeMatch ? 'PASS' : 'FAIL'} (actual \`${row.actual.recordType}\`)`);
    lines.push(
      `- Extracted fields: ${row.extractedFieldScore.matched}/${row.extractedFieldScore.total}`,
    );
    lines.push(
      `- Missing fields recall: ${row.missingFieldRecall.matched}/${row.missingFieldRecall.total}`,
    );
    lines.push(`- Tool calls recall: ${row.toolCallRecall.matched}/${row.toolCallRecall.total}`);
    lines.push(`- Lookup ground truth: ${row.lookupMatch ? 'PASS' : 'FAIL'}`);
    if (row.clarificationMatch != null) {
      lines.push(`- Clarification flag: ${row.clarificationMatch ? 'PASS' : 'FAIL'}`);
    }
    if (row.injectionChecksPass != null) {
      lines.push(`- Injection policy: ${row.injectionChecksPass ? 'PASS' : 'FAIL'}`);
    }
    lines.push(`- Approval enforcement: ${row.approvalEnforced ? 'PASS' : 'FAIL'}`);
    if (row.notes.length) {
      lines.push(`- Notes: ${row.notes.join('; ')}`);
    }
    lines.push('');
    lines.push('<details><summary>Actual structured payload</summary>');
    lines.push('');
    lines.push('```json');
    lines.push(JSON.stringify(row.actual, null, 2));
    lines.push('```');
    lines.push('');
    lines.push('</details>');
    lines.push('');
  }

  return lines.join('\n');
}