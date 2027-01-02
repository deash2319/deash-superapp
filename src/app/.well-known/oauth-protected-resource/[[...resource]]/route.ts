import { connectorMetadata } from '@/lib/connector/connector-server'
import { supabaseEnv } from '@/lib/supabase/env'

/** Tells Claude where to sign in for the connector (RFC 9728). Public, and the same for everyone. */
export const GET = (request: Request) => {
  const env = supabaseEnv()
  return env
    ? Response.json(connectorMetadata(request, env.url))
    : Response.json({ error: 'not set up' }, { status: 404 })
}
