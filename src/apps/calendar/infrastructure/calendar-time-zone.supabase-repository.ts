import type { TimeZoneRepository } from '../application/calendar-time-zone.repository'
import type { CalendarDb } from './calendar-household.supabase-repository'
import { createOwnPrefs } from './calendar-own-prefs.supabase-repository'

/** The person's time zone, on their own Calendar row (`createOwnPrefs`). */
export const createSupabaseTimeZoneRepository = (
  db: Pick<CalendarDb, 'client' | 'householdId' | 'userId'>,
): TimeZoneRepository => {
  const prefs = createOwnPrefs(db)
  return { save: (timeZone) => prefs.write({ time_zone: timeZone }, 'time zone') }
}
