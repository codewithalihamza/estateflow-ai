import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@estateflow/contracts'],
};

export default nextConfig;