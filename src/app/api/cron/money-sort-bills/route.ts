import { runMoneySortBills } from '@/apps/money'
import { isCronRequest } from '@/lib/cron'

/**
 * Sorts Money's shared bills that were added without a category. Supabase calls it with the cron
 * secret right after one is saved, and every hour while some still wait (ADR-0033).
 */
export const GET = async (request: Request) => {
  if (!isCronRequest(request)) return new Response('Unauthorized', { status: 401 })
  return Response.json(await runMoneySortBills())
}
