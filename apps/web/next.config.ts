import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@estateflow/contracts'],
  output: 'standalone',
};

export default nextConfig;