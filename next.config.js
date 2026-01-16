/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  experimental: {
    serverComponentsExternalPackages: ['d3', 'd3-sankey'],
  },
};

module.exports = nextConfig;
