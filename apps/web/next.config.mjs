/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ['@prisma/client', 'prisma'],
  transpilePackages: [
    '@ralph-director/shared',
    '@ralph-director/socket-events',
    '@ralph-director/ralph-protocol',
  ],
  webpack: (config, { dev }) => {
    config.externals = config.externals || [];
    config.externals.push({ 'node-pty': 'commonjs node-pty' });
    // Prevent stale/corrupt filesystem cache from referencing missing chunks (e.g. ./930.js)
    // after HMR or mixing `next build` artifacts with `next dev`.
    if (dev) {
      config.cache = false;
    }
    return config;
  },
};

export default nextConfig;
