import { runCalendarSummary } from '@/apps/calendar'
import { isCronRequest } from '@/lib/cron'

/**
 * Sends Calendar's daily summaries: `today` at 7:30 AM and `week` (the next 7 days) at 9 PM,
 * Singapore time. Supabase's schedule calls this with the cron secret (ADR-0010).
 */
export const GET = async (request: Request, { params }: { params: Promise<{ kind: string }> }) => {
  if (!isCronRequest(request)) return new Response('Unauthorized', { status: 401 })

  const result = await runCalendarSummary((await params).kind)
  if (!result.ok && result.error === 'unknown-kind')
    return new Response('Not found', { status: 404 })
  if (!result.ok) return new Response('Push is not configured', { status: 503 })
  return Response.json(result.value)
}
