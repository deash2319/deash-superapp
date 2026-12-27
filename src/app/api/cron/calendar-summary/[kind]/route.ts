import { runCalendarSummary } from '@/apps/calendar'
import { isCronRequest } from '@/lib/cron'

/**
 * Sends Calendar's daily summaries to everyone for whom it is time: today's plans at 7:30 AM and
 * the next 7 days at 9 PM, on their own clock. Supabase's schedule calls `due` every half hour
 * with the cron secret (ADR-0010); `today` and `week` are the older schedule's names.
 */
export const GET = async (request: Request, { params }: { params: Promise<{ kind: string }> }) => {
  if (!isCronRequest(request)) return new Response('Unauthorized', { status: 401 })

  const result = await runCalendarSummary((await params).kind)
  if (!result.ok && result.error === 'unknown-kind')
    return new Response('Not found', { status: 404 })
  if (!result.ok) return new Response('Push is not configured', { status: 503 })
  return Response.json(result.value)
}
