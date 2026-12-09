import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@ccs/core', '@ccs/ui'],
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  experimental: {
    optimizePackageImports: ['@mantine/core', '@mantine/hooks'],
  },
};

export default nextConfig;
