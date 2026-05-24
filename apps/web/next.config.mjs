/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client', 'prisma'],
  },
  transpilePackages: [
    '@ralph-director/shared',
    '@ralph-director/socket-events',
    '@ralph-director/ralph-protocol',
  ],
  webpack: (config) => {
    config.externals = config.externals || [];
    config.externals.push({ 'node-pty': 'commonjs node-pty' });
    return config;
  },
};

export default nextConfig;
