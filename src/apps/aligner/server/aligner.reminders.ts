import 'server-only'
import { createWebPushSender } from '@/integrations/push/push'
import { getSignedInUserId } from '@/lib/auth/signed-in-user'
import { createSupabasePushNotifier } from '@/lib/push/push.container'
import type { Result } from '@/lib/result'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { ReminderNotifier } from '../application/aligner-reminder.repository'
import { sendReminders, type ReminderRun } from '../application/aligner-send-reminders.use-case'
import { TEST_REMINDER } from '../domain/aligner-reminder.entity'
import { createSupabaseReminderRepository } from '../infrastructure/aligner-reminder.supabase-repository'

const APP_SLUG = 'aligner'

/**
 * The scheduled job: sends every reminder due now. Supabase calls it every minute that a
 * reminder is due (ADR-0010). Uses the service role, since nobody is signed in.
 */
export const runAlignerReminders = async (
  now = new Date(),
): Promise<Result<ReminderRun, 'not-configured'>> => {
  const send = createWebPushSender()
  if (!send) return { ok: false, error: 'not-configured' }
  const admin = createAdminClient()
  const { notify } = createSupabasePushNotifier(admin, send)
  const toWearer: ReminderNotifier = (wearerId, message) => notify(wearerId, APP_SLUG, message)
  const run = await sendReminders({
    reminders: createSupabaseReminderRepository(admin),
    notify: toWearer,
  })(now)
  return { ok: true, value: run }
}

/**
 * Sends a test notification to the signed-in person's own phones, read with their own
 * session (RLS), so no service role is involved. True when at least one phone got it.
 */
export const sendAlignerTestReminder = async (): Promise<boolean> => {
  const send = createWebPushSender()
  const userId = await getSignedInUserId()
  if (!send || !userId) return false
  const { notify } = createSupabasePushNotifier(await createClient(), send)
  const tally = await notify(userId, APP_SLUG, TEST_REMINDER)
  return tally.sent > 0
}
