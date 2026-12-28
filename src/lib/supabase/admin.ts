import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { supabaseEnv } from './env'
import { freshTokenFetch } from './fresh-token-fetch'

/** Bypasses row-level security. Only for scheduled jobs that act for no user. */
export const createAdminClient = () => {
  const env = supabaseEnv()
  const secretKey = process.env.SUPABASE_SECRET_KEY
  if (!env || !secretKey) throw new Error('Supabase admin environment variables are not set')
  return createClient(env.url, secretKey, {
    auth: { persistSession: false },
    // The secret key can be refused for a second too; see fresh-token-fetch.ts.
    global: { fetch: freshTokenFetch() },
  })
}
