import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { connection } from 'next/server'
import { cache } from 'react'
import { z } from 'zod'
import type { Result } from '@/lib/result'
import { supabaseEnv } from '@/lib/supabase/env'
import { readClaims } from '@/lib/supabase/read-claims'
import { createClient } from '@/lib/supabase/server'

export type Viewer = { userId: string; householdId: string; client: SupabaseClient }
export type ViewerError = 'signed-out' | 'no-household'

// A claim that isn't a uuid is ignored, so a bad token falls back to the table, never trusted.
const claimsSchema = z.object({ sub: z.uuid(), household_id: z.uuid().optional() })
const membershipSchema = z.object({ household_id: z.string() })

/**
 * The person's earliest live membership, the same rule as the access-token hook. Only used
 * for a token issued before the hook was on (ADR-0015). RLS returns only their own rows.
 */
const findHouseholdId = async (client: SupabaseClient, userId: string) => {
  const { data, error } = await client
    .schema('core')
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .eq('is_deleted', false)
    .order('created_at')
    .limit(1)
    .maybeSingle()
  if (error) {
    throw new Error(
      `viewer: find household failed: ${error.message || error.code || 'unknown error'}`,
    )
  }
  return data ? membershipSchema.parse(data).household_id : null
}

/**
 * Who is asking and which household, for this request (ADR-0015). Cached per request with
 * React `cache`. Reads `household_id` from the access token; one membership query only when
 * the token has none. Server actions call it themselves: an action must never trust the proxy.
 */
export const getViewer = cache(async (): Promise<Result<Viewer, ViewerError>> => {
  if (!supabaseEnv()) return { ok: false, error: 'signed-out' }
  // The Supabase client reads the clock as it starts; tell Next this is per request, so a
  // page that reaches here without its own `connection()` is not treated as prerenderable.
  await connection()
  const client = await createClient()
  const { data } = await readClaims(client)
  const sub = data?.claims.sub
  if (!sub) return { ok: false, error: 'signed-out' }

  const claims = claimsSchema.safeParse(data.claims)
  const fromToken = claims.success ? claims.data.household_id : undefined
  const householdId = fromToken ?? (await findHouseholdId(client, sub))
  if (!householdId) return { ok: false, error: 'no-household' }
  return { ok: true, value: { userId: sub, householdId, client } }
})
