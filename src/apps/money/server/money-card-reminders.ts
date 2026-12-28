import 'server-only'
import { createWebPushSender } from '@/integrations/push/push'
import { getSignedInUserId } from '@/lib/auth/signed-in-user'
import { createSupabasePushNotifier } from '@/lib/push/push.container'
import type { Result } from '@/lib/result'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { ReminderNotifier } from '../application/money-card-reminder.repository'
import {
  sendCardReminders,
  type CardReminderRun,
} from '../application/money-send-card-reminders.use-case'
import { DEFAULT_REMINDER_TIME_ZONE, TEST_REMINDER } from '../domain/money-card-reminder.entity'
import { createSupabaseCardReminderRepository } from '../infrastructure/money-card-reminder.supabase-repository'

const APP_SLUG = 'money'

/**
 * The scheduled job: card reminders to both people in each household, at 9 AM where each of
 * them is. Supabase calls it every half hour (ADR-0010). Uses the service role, since nobody is
 * signed in.
 */
export const runMoneyCardReminders = async (
  now = new Date(),
): Promise<Result<CardReminderRun, 'not-configured'>> => {
  const send = createWebPushSender()
  if (!send) return { ok: false, error: 'not-configured' }
  const admin = createAdminClient()
  const { notify } = createSupabasePushNotifier(admin, send)
  const toMember: ReminderNotifier = (userId, message) => notify(userId, APP_SLUG, message)
  const run = await sendCardReminders({
    reminders: createSupabaseCardReminderRepository(admin),
    notify: toMember,
    defaultTimeZone: DEFAULT_REMINDER_TIME_ZONE,
    // The error only: never whose card it was or what is on it.
    onError: (error) =>
      console.error('money card reminder not sent', error instanceof Error ? error.message : error),
  })(now)
  return { ok: true, value: run }
}

/**
 * Sends a test notification to the signed-in person's own Money phones, read with their own
 * session (RLS), so no service role is involved. True when at least one phone got it.
 */
export const sendMoneyTestReminder = async (): Promise<boolean> => {
  const send = createWebPushSender()
  const userId = await getSignedInUserId()
  if (!send || !userId) return false
  const { notify } = createSupabasePushNotifier(await createClient(), send)
  const tally = await notify(userId, APP_SLUG, TEST_REMINDER)
  return tally.sent > 0
}
