import 'server-only'
import { supabaseEnv } from '@/lib/supabase/env'
import { readClaims } from '@/lib/supabase/read-claims'
import { createClient } from '@/lib/supabase/server'

/**
 * The signed-in person's id, or null. Server actions check it themselves: the proxy guards
 * pages, but an action must never trust that it was reached through one.
 */
export const getSignedInUserId = async (): Promise<string | null> => {
  if (!supabaseEnv()) return null
  const supabase = await createClient()
  const { data } = await readClaims(supabase)
  return data?.claims.sub ?? null
}
