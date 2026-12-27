import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { supabaseEnv } from './env'
import { readClaims } from './read-claims'

/** Refreshes the session cookie and reports whether the request is signed in. */
export const refreshSession = async (request: NextRequest) => {
  let response = NextResponse.next({ request })
  const env = supabaseEnv()
  if (!env) return { response, isSignedIn: false }

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (all, headers) => {
        all.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        all.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value))
      },
    },
  })
  const { data } = await readClaims(supabase)
  return { response, isSignedIn: Boolean(data?.claims) }
}
