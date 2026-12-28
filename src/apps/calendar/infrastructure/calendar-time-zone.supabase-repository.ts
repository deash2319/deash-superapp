import type { TimeZoneRepository } from '../application/calendar-time-zone.repository'
import {
  calendarDbError,
  UNIQUE_VIOLATION,
  type CalendarDb,
} from './calendar-household.supabase-repository'

/**
 * The person's time zone on their Calendar row in `core.user_app_prefs`, which also holds their
 * light or dark choice. RLS stops writes to the other person's row.
 */
export const createSupabaseTimeZoneRepository = ({
  client,
  householdId,
  userId,
}: Pick<CalendarDb, 'client' | 'householdId' | 'userId'>): TimeZoneRepository => {
  const table = () => client.schema('core').from('user_app_prefs')
  const update = async (timeZone: string) => {
    const { data, error } = await table()
      .update({ time_zone: timeZone })
      .eq('household_id', householdId)
      .eq('user_id', userId)
      .eq('app_slug', 'calendar')
      .eq('is_deleted', false)
      .select('id')
    if (error) throw calendarDbError('save time zone', error)
    return data.length > 0
  }
  return {
    save: async (timeZone) => {
      if (await update(timeZone)) return
      const { error } = await table().insert({
        household_id: householdId,
        app_slug: 'calendar',
        time_zone: timeZone,
      })
      // Picking light or dark at the same moment may have just added the row.
      if (error?.code === UNIQUE_VIOLATION) await update(timeZone)
      else if (error) throw calendarDbError('add time zone', error)
    },
  }
}
