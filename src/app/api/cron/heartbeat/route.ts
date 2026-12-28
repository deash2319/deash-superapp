import { isCronRequest } from '@/lib/cron'
import { createAdminClient } from '@/lib/supabase/admin'

/** A daily write, so the free Supabase project is not paused for inactivity. */
export const GET = async (request: Request) => {
  if (!isCronRequest(request)) return new Response('Unauthorized', { status: 401 })

  const { error } = await createAdminClient().schema('core').from('heartbeat').insert({})
  if (error) throw new Error(`Heartbeat failed: ${error.message}`)
  return Response.json({ ok: true })
}
