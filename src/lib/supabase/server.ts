import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseEnv } from './env'
import { freshTokenFetch } from './fresh-token-fetch'

/** Supabase client acting as the signed-in user. Create one per request. */
export const createClient = async () => {
  const env = supabaseEnv()
  if (!env) throw new Error('Supabase environment variables are not set')
  const cookieStore = await cookies()

  return createServerClient(env.url, env.key, {
    // A sign-in renewed a moment ago can be refused for a second; see fresh-token-fetch.ts.
    global: { fetch: freshTokenFetch() },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (all) => {
        try {
          all.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Server Components cannot write cookies; the proxy refreshes the session instead.
        }
      },
    },
  })
}
