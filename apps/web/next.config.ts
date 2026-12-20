import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadEnvConfig } from '@next/env';
import type { NextConfig } from 'next';

const monorepoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
loadEnvConfig(monorepoRoot);

const nextConfig: NextConfig = {
  transpilePackages: ['@estateflow/contracts'],
  output: 'standalone',
};

export default nextConfig;