import { runMoneyCardReminders } from '@/apps/money'
import { isCronRequest } from '@/lib/cron'

/**
 * Sends Money's card reminders to everyone for whom it is time: 9 AM on the day a check is due,
 * and 3 days later if nobody ticked it off. Supabase's schedule calls it every half hour with
 * the cron secret (ADR-0010).
 */
export const GET = async (request: Request) => {
  if (!isCronRequest(request)) return new Response('Unauthorized', { status: 401 })
  const result = await runMoneyCardReminders()
  if (!result.ok) return new Response('Push is not configured', { status: 503 })
  return Response.json(result.value)
}
