import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Aligner check-ins send up to three photos to a server action. Phones shrink them first,
    // and Vercel refuses request bodies over 4.5 MB, so this stays under that.
    serverActions: { bodySizeLimit: '4mb' },
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default nextConfig
