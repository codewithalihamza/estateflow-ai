import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { config as loadEnv } from 'dotenv';

loadEnv({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../.env') });

import { formatEvalReportMarkdown } from '../src/agent/eval/eval-report.js';
import { runOneInboxEval } from '../src/agent/eval/eval-runner.js';

async function main() {
  const summary = await runOneInboxEval();
  const markdown = formatEvalReportMarkdown(summary);
  const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'eval-reports');
  mkdirSync(outDir, { recursive: true });
  const reportPath = path.join(outDir, 'one-inbox-eval-latest.md');
  writeFileSync(reportPath, markdown, 'utf8');
  console.log(markdown);
  console.log(`\nWrote ${reportPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});