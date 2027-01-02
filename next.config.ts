import type { NextConfig } from 'next'
import { z } from 'zod'

const KEYS_TIMEOUT_MS = 5000

// Only public keys may be built in. A shared secret (`oct`) would fail this check.
const signingKeysSchema = z.object({
  keys: z.array(
    z.looseObject({
      kty: z.enum(['EC', 'RSA']),
      kid: z.string(),
      key_ops: z.array(z.string()),
    }),
  ),
})

/**
 * Supabase's public sign-in keys as JSON, read once while building, so no request has to fetch
 * them (`src/lib/supabase/read-claims.ts`). Empty when Supabase is not set up or does not
 * answer: the build goes on, and the keys are fetched when needed, as before.
 */
const readSigningKeys = async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!url) return ''
  try {
    const response = await fetch(`${url}/auth/v1/.well-known/jwks.json`, {
      signal: AbortSignal.timeout(KEYS_TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`status ${response.status}`)
    return JSON.stringify(signingKeysSchema.parse(await response.json()))
  } catch (error) {
    console.warn('Sign-in keys not built in:', error instanceof Error ? error.message : error)
    return ''
  }
}

const nextConfig = async (): Promise<NextConfig> => ({
  // Money's Us and Split are now Record and Scan; links and phones remember the old addresses.
  redirects: async () => [
    { source: '/money/us/:path*', destination: '/money/record/:path*', permanent: false },
    { source: '/money/split', destination: '/money/scan', permanent: false },
  ],
  env: { SUPABASE_SIGNING_KEYS: await readSigningKeys() },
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
})

export default nextConfig
