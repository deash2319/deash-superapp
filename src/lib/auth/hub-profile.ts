import 'server-only'
import { connection } from 'next/server'
import { z } from 'zod'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'

const profilesSchema = z.array(z.object({ id: z.string(), display_name: z.string() }))

export type HubProfile = { name: string | null; partner: string | null }

const nobody: HubProfile = { name: null, partner: null }

/** Names for the greeting. They are decoration, so a failure never blocks the home screen. */
export const getHubProfile = async (): Promise<HubProfile> => {
  if (!supabaseEnv()) return nobody
  // Both outside the try: Next signals "render per request" by throwing from them.
  // connection() is needed because the Supabase client reads the clock as it starts.
  await connection()
  const supabase = await createClient()

  try {
    const { data: auth } = await supabase.auth.getClaims()
    // RLS returns only your own profile and those of your household.
    const { data, error } = await supabase
      .schema('core')
      .from('profiles')
      .select('id, display_name')
      .eq('is_deleted', false)
    if (error) throw new Error(error.message || error.code)

    const profiles = profilesSchema.parse(data)
    const own = auth?.claims.sub
    return {
      name: profiles.find((profile) => profile.id === own)?.display_name ?? null,
      partner: profiles.find((profile) => profile.id !== own)?.display_name ?? null,
    }
  } catch (error) {
    console.error('getHubProfile failed', error instanceof Error ? error.message : error)
    return nobody
  }
}
