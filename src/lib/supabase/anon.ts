import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { supabaseEnv } from './env'

/**
 * A client with the publishable key and no signed-in session: it acts as `anon`, so it reaches
 * only what `anon` is granted (the wedding guest page's functions, ADR-0018). Null without
 * Supabase settings.
 */
export const createAnonClient = () => {
  const env = supabaseEnv()
  return env
    ? createClient(env.url, env.key, { auth: { persistSession: false, autoRefreshToken: false } })
    : null
}
