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
import { DEFAULT_TIME_ZONE, SUMMARY_KINDS, type SummaryKind } from '../domain/calendar.constants'
import { createSupabaseSummaryRepository } from '../infrastructure/calendar-summary.supabase-repository'

const APP_SLUG = 'calendar'

/** What a call may send: `due` is either summary; `today` and `week` are the older schedule's. */
const kindsFor = (asked: string): readonly SummaryKind[] =>
  asked === 'due' ? SUMMARY_KINDS : SUMMARY_KINDS.filter((kind) => kind === asked)

/**
 * The scheduled job: sends today's plans (7:30 AM) and the next 7 days (9 PM) to everyone for
 * whom it is that time now. Supabase calls it every half hour (ADR-0010). Uses the service role,
 * since nobody is signed in.
 */
export const runCalendarSummary = async (
  kind: string,
  now = new Date(),
): Promise<Result<SummaryRun, 'unknown-kind' | 'not-configured'>> => {
  const kinds = kindsFor(kind)
  if (kinds.length === 0) return { ok: false, error: 'unknown-kind' }
  const send = createWebPushSender()
  if (!send) return { ok: false, error: 'not-configured' }
  const admin = createAdminClient()
  const { notify } = createSupabasePushNotifier(admin, send)
  const toMember: SummaryNotifier = (userId, message) => notify(userId, APP_SLUG, message)
  const run = await sendSummaries({
    summaries: createSupabaseSummaryRepository(admin),
    notify: toMember,
    defaultTimeZone: DEFAULT_TIME_ZONE,
    // The error only: never whose calendar it was or what is on it.
    onError: (error) =>
      console.error('calendar summary not sent', error instanceof Error ? error.message : error),
  })(kinds, now)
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
