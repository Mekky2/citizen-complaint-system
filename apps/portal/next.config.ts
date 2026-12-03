import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@ccs/core', '@ccs/ui'],
  experimental: {
    optimizePackageImports: ['@mantine/core', '@mantine/hooks'],
  },
};

export default nextConfig;
