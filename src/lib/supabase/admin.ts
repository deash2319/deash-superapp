import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { supabaseEnv } from './env'

/** Bypasses row-level security. Only for scheduled jobs that act for no user. */
export const createAdminClient = () => {
  const env = supabaseEnv()
  const secretKey = process.env.SUPABASE_SECRET_KEY
  if (!env || !secretKey) throw new Error('Supabase admin environment variables are not set')
  return createClient(env.url, secretKey, { auth: { persistSession: false } })
}
