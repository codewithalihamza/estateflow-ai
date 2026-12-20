import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { config } from 'dotenv';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const monorepoRoot = path.resolve(pkgRoot, '../..');

config({ path: path.join(monorepoRoot, '.env') });

const prismaArgs = process.argv.slice(2);
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const result = spawnSync(npx, ['prisma', ...prismaArgs], {
  stdio: 'inherit',
  env: process.env,
  cwd: pkgRoot,
  shell: process.platform === 'win32',
});

process.exit(result.status ?? 1);