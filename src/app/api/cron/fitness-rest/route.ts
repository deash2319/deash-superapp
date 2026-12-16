import { runFitnessRestAlerts } from '@/apps/fitness'
import { isCronRequest } from '@/lib/cron'

/**
 * Sends Gym's rest timer alerts. Supabase's schedule checks every 10 seconds and calls this
 * when one is due, with the cron secret (ADR-0010).
 */
export const GET = async (request: Request) => {
  if (!isCronRequest(request)) return new Response('Unauthorized', { status: 401 })

  const result = await runFitnessRestAlerts()
  if (!result.ok) return new Response('Push is not configured', { status: 503 })
  return Response.json(result.value)
}
