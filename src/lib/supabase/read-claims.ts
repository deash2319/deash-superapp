import type { JWK, SupabaseClient } from '@supabase/supabase-js'

type ClaimsClient = { auth: Pick<SupabaseClient['auth'], 'getClaims'> }

/** The public sign-in keys put in by `next.config.ts` at build time, or none. */
const builtInKeys = () => {
  const saved = process.env.SUPABASE_SIGNING_KEYS
  return saved ? (JSON.parse(saved) as { keys: JWK[] }) : undefined
}

/**
 * Checks the session's token and returns what it says about the person. The token's signature is
 * always checked; the built-in keys only save fetching them, which every newly started server
 * did before it could answer (about 0.25 s each time, 27 Dec 2026). A token signed with a key
 * that isn't built in, such as after a key change, still makes Supabase's client fetch the keys.
 */
export const readClaims = (client: ClaimsClient) =>
  client.auth.getClaims(undefined, { jwks: builtInKeys() })
