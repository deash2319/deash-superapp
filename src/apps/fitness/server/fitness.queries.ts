import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import { getPhoneTimeZone } from '@/lib/time-zone/phone-time-zone'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import { createSupabaseRestAlerts } from '../infrastructure/fitness-rest-alert.supabase-repository'
import { createSupabaseFitnessRepositories } from '../infrastructure/fitness-rows.supabase-repository'
import { geminiCoach } from './fitness-coach.gemini'
import {
  createFitnessContainer,
  type FitnessContainer,
  type FitnessOverview,
} from './fitness.container'

/**
 * The use cases for whoever is signed in, or null when nobody is or they are in no household.
 * Built fresh for every request on the shared viewer (ADR-0015), so the household needs no read
 * of its own, and with the person's own session, so RLS decides what they may read and write.
 */
export const getSignedInFitness = async (): Promise<FitnessContainer | null> => {
  const viewer = await getViewer()
  if (!viewer.ok) return null
  const { client, householdId, userId } = viewer.value
  const timeZone = await getPhoneTimeZone()
  const repositories = createSupabaseFitnessRepositories(client, { householdId, userId })
  return createFitnessContainer(repositories, {
    personId: userId,
    // Without a time zone yet (a first visit), the server's own day has to do.
    ...(timeZone && { today: () => wallClockIn(timeZone).slice(0, 10) }),
    coach: geminiCoach,
    restAlerts: createSupabaseRestAlerts(client, { householdId, userId }),
  })
}

/**
 * Your training for the first screen, read on the server in the layout. Null when nobody is
 * signed in or they are in no household: the store then loads from the browser as before.
 */
export const loadFitnessStart = async (): Promise<FitnessOverview | null> => {
  const app = await getSignedInFitness()
  return app ? app.getOverview() : null
}
