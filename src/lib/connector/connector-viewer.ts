import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { supabaseEnv } from '@/lib/supabase/env'
import { freshTokenFetch } from '@/lib/supabase/fresh-token-fetch'
import { readClaims } from '@/lib/supabase/read-claims'
import type { ConnectorViewer } from './connector.types'

// Only a token made for a connector has a `client_id`. One from our own sign-in is refused, so a
// session taken from a browser cannot be used here.
const claimsSchema = z.object({
  sub: z.uuid(),
  household_id: z.uuid(),
  client_id: z.string().min(1),
  role: z.literal('authenticated'),
})

const bearerOf = (request: Request) =>
  /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? null

/**
 * Who a connector's request is for, or null when its token is missing, wrong, out of date or not a
 * connector's. The signature is checked with Supabase's public keys; the database checks the token
 * again on every query, and lets it reach `pins` only (ADR-0035).
 */
export const readConnectorViewer = async (request: Request): Promise<ConnectorViewer | null> => {
  const env = supabaseEnv()
  const token = bearerOf(request)
  if (!env || !token) return null
  const client = createClient(env.url, env.key, {
    global: { fetch: freshTokenFetch(), headers: { authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data, error } = await readClaims({
    auth: { getClaims: (_, options) => client.auth.getClaims(token, options) },
  })
  const claims = claimsSchema.safeParse(data?.claims)
  if (error || !claims.success) return null
  return { userId: claims.data.sub, householdId: claims.data.household_id, client }
}
