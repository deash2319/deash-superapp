import 'server-only'
import { createWebPushSender } from '@/integrations/push/push'
import { getSignedInUserId } from '@/lib/auth/signed-in-user'
import { createSupabasePushNotifier } from '@/lib/push/push.container'
import type { Result } from '@/lib/result'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { SummaryNotifier } from '../application/calendar-summary.repository'
import { sendSummaries, type SummaryRun } from '../application/calendar-send-summaries.use-case'
import { TEST_SUMMARY } from '../domain/calendar-summary.entity'
import { SUMMARY_KINDS, SUMMARY_TIME_ZONE } from '../domain/calendar.constants'
import { createSupabaseSummaryRepository } from '../infrastructure/calendar-summary.supabase-repository'

const APP_SLUG = 'calendar'

const isSummaryKind = (kind: string): kind is (typeof SUMMARY_KINDS)[number] =>
  (SUMMARY_KINDS as readonly string[]).includes(kind)

/**
 * The scheduled job: sends today's plans (7:30 AM) or the next 7 days (9 PM) to everyone in
 * every household. Supabase calls it at those times (ADR-0010). Uses the service role, since
 * nobody is signed in.
 */
export const runCalendarSummary = async (
  kind: string,
  now = new Date(),
): Promise<Result<SummaryRun, 'unknown-kind' | 'not-configured'>> => {
  if (!isSummaryKind(kind)) return { ok: false, error: 'unknown-kind' }
  const send = createWebPushSender()
  if (!send) return { ok: false, error: 'not-configured' }
  const admin = createAdminClient()
  const { notify } = createSupabasePushNotifier(admin, send)
  const toMember: SummaryNotifier = (userId, message) => notify(userId, APP_SLUG, message)
  const run = await sendSummaries({
    summaries: createSupabaseSummaryRepository(admin, SUMMARY_TIME_ZONE),
    notify: toMember,
    timeZone: SUMMARY_TIME_ZONE,
    // The error only: never whose calendar it was or what is on it.
    onError: (error) =>
      console.error('calendar summary not sent', error instanceof Error ? error.message : error),
  })(kind, now)
  return { ok: true, value: run }
}

/**
 * Sends a test notification to the signed-in person's own Calendar phones, read with their own
 * session (RLS), so no service role is involved. True when at least one phone got it.
 */
export const sendCalendarTestSummary = async (): Promise<boolean> => {
  const send = createWebPushSender()
  const userId = await getSignedInUserId()
  if (!send || !userId) return false
  const { notify } = createSupabasePushNotifier(await createClient(), send)
  const tally = await notify(userId, APP_SLUG, TEST_SUMMARY)
  return tally.sent > 0
}
