import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@kestrel/shared'],
  compress: true,
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
