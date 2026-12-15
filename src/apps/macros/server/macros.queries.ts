import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import type { Result } from '@/lib/result'
import { getPhoneTimeZone } from '@/lib/time-zone/phone-time-zone'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import type { MacrosOverview } from '../application/macros-get-overview.use-case'
import { MACROS_DAYS_LOADED, type MacrosError } from '../domain/macros.constants'
import { addDaysToKey, isDateKey } from '../domain/macros-day.entity'
import { createSupabaseMacrosContainer, type MacrosContainer } from './macros.container'

/**
 * Every data action starts here: the use cases on Supabase for whoever is signed in, in their
 * household, from the shared viewer (ADR-0015) with no read of its own. The browser never talks
 * to the database itself, and row-level security checks every query again.
 */
export const openMacros = async (): Promise<Result<MacrosContainer, MacrosError>> => {
  const viewer = await getViewer()
  if (!viewer.ok) return viewer
  const { client, householdId, userId } = viewer.value
  return { ok: true, value: createSupabaseMacrosContainer({ client, householdId, userId }) }
}

/**
 * Your targets and the foods you logged in the last 60 days, counted back from the phone's day,
 * read on the server in the layout. Null when nobody is signed in, they are in no household, or
 * the phone's time zone is not known yet (first visit): the store then loads from the browser.
 */
export const loadMacrosStart = async (): Promise<MacrosOverview | null> => {
  const timeZone = await getPhoneTimeZone()
  if (!timeZone) return null
  const app = await openMacros()
  if (!app.ok) return null
  const today = wallClockIn(timeZone).slice(0, 10)
  if (!isDateKey(today)) return null
  return app.value.getOverview(addDaysToKey(today, -(MACROS_DAYS_LOADED - 1)))
}
