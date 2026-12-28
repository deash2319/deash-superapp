import 'server-only'
import { createWebPushSender } from '@/integrations/push/push'
import { getSignedInUserId } from '@/lib/auth/signed-in-user'
import { createSupabasePushNotifier } from '@/lib/push/push.container'
import type { Result } from '@/lib/result'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { RestAlertNotifier } from '../application/fitness-rest-alert.repository'
import { sendRestAlerts, type RestAlertRun } from '../application/fitness-send-rest-alerts.use-case'
import { REST_TEST_MESSAGE } from '../domain/fitness-rest-alert.entity'
import { createSupabaseRestAlertQueue } from '../infrastructure/fitness-rest-alert.supabase-repository'

const APP_SLUG = 'fitness'

/**
 * The scheduled job: sends every rest alert due now. Supabase checks every 10 seconds and calls
 * it only when one is due (ADR-0010). Uses the service role, since nobody is signed in.
 */
export const runFitnessRestAlerts = async (
  now = new Date(),
): Promise<Result<RestAlertRun, 'not-configured'>> => {
  const send = createWebPushSender()
  if (!send) return { ok: false, error: 'not-configured' }
  const admin = createAdminClient()
  const { notify } = createSupabasePushNotifier(admin, send)
  const toPerson: RestAlertNotifier = (personId, message) => notify(personId, APP_SLUG, message)
  const run = await sendRestAlerts({
    alerts: createSupabaseRestAlertQueue(admin),
    notify: toPerson,
  })(now)
  return { ok: true, value: run }
}

/**
 * Sends a test alert to the signed-in person's own phones, read with their own session (RLS).
 * True when at least one phone got it.
 */
export const sendFitnessTestAlert = async (): Promise<boolean> => {
  const send = createWebPushSender()
  const userId = await getSignedInUserId()
  if (!send || !userId) return false
  const { notify } = createSupabasePushNotifier(await createClient(), send)
  const tally = await notify(userId, APP_SLUG, REST_TEST_MESSAGE)
  return tally.sent > 0
}
