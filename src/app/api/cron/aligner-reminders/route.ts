import { runAlignerReminders } from '@/apps/aligner'
import { isCronRequest } from '@/lib/cron'

/**
 * Sends Aligner Tracker's 30 and 60-minute reminders. Supabase's schedule calls this every
 * minute that one is due, with the cron secret (ADR-0010).
 */
export const GET = async (request: Request) => {
  if (!isCronRequest(request)) return new Response('Unauthorized', { status: 401 })

  const result = await runAlignerReminders()
  if (!result.ok) return new Response('Push is not configured', { status: 503 })
  return Response.json(result.value)
}
