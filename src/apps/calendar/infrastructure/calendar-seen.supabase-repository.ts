import type { SeenRepository } from '../application/calendar-seen.repository'
import {
  calendarDbError,
  readAllRows,
  UNIQUE_VIOLATION,
  type CalendarDb,
} from './calendar-household.supabase-repository'
import { pickColumn } from './calendar.mappers'

/** Which events the signed-in person has acknowledged, in `calendar.event_seen`. */
export const createSupabaseSeenRepository = ({
  client,
  householdId,
  userId,
}: Pick<CalendarDb, 'client' | 'householdId' | 'userId'>): SeenRepository => {
  const table = () => client.schema('calendar').from('event_seen')
  const listSeen = async () => {
    const rows = await readAllRows('list seen events', (from, to) =>
      table()
        .select('event_id')
        .eq('household_id', householdId)
        .eq('user_id', userId)
        .eq('is_deleted', false)
        .order('event_id')
        .range(from, to),
    )
    return pickColumn(rows, 'event_id')
  }
  return {
    listSeenEventIds: listSeen,
    markSeen: async (eventIds) => {
      const seen = new Set(await listSeen())
      const rows = [...new Set(eventIds)]
        .filter((id) => !seen.has(id))
        .map((eventId) => ({ household_id: householdId, event_id: eventId, user_id: userId }))
      if (rows.length === 0) return
      const { error } = await table().insert(rows)
      // The other tab may have marked them a moment ago; they are seen either way.
      if (error && error.code !== UNIQUE_VIOLATION) throw calendarDbError('mark seen', error)
    },
  }
}
