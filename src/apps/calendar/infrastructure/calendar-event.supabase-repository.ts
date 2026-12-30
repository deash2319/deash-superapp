import type { EventRepository } from '../application/calendar-event.repository'
import {
  calendarDbError,
  readAllRows,
  type CalendarDb,
} from './calendar-household.supabase-repository'
import {
  EVENT_COLUMNS,
  STORED_EVENT_COLUMNS,
  RESTORE_COLUMNS,
  softDeleteColumns,
  toEvent,
  toEventChange,
  toEventInsert,
  toStoredEvent,
} from './calendar.mappers'

/** The household's events, in `calendar.events`. Every read skips deleted rows. */
export const createSupabaseEventRepository = ({
  client,
  householdId,
  userId,
  timeZone,
}: CalendarDb): EventRepository => {
  const table = () => client.schema('calendar').from('events')
  return {
    listLive: async () => {
      const rows = await readAllRows('list events', (from, to) =>
        table()
          .select(EVENT_COLUMNS)
          .eq('household_id', householdId)
          .eq('is_deleted', false)
          .order('starts_at')
          .order('id')
          .range(from, to),
      )
      return rows.map((row) => toEvent(row, timeZone))
    },
    findById: async (id) => {
      const { data, error } = await table()
        .select(STORED_EVENT_COLUMNS)
        .eq('id', id)
        .eq('household_id', householdId)
        .eq('is_deleted', false)
        .limit(1)
      if (error) throw calendarDbError('find event', error)
      const [row] = data
      return row ? toStoredEvent(row, timeZone) : null
    },
    add: async (event) => {
      const { error } = await table().insert(toEventInsert(event, householdId, timeZone))
      if (error) throw calendarDbError('add event', error)
    },
    update: async (event) => {
      const { data, error } = await table()
        .update(toEventChange(event, timeZone))
        .eq('id', event.id)
        .eq('household_id', householdId)
        .eq('is_deleted', false)
        // The database touches this on every save, so a save in between matches no row.
        .eq('updated_at', event.version)
        .select('id')
      if (error) throw calendarDbError('save event', error)
      return data.length > 0
    },
    softDelete: async (ids) => {
      // DECISION: never DELETE; the row is marked deleted so Undo can bring it back — ADR-0003
      const { error } = await table()
        .update(softDeleteColumns(userId, new Date()))
        .in('id', [...ids])
        .eq('household_id', householdId)
        .eq('is_deleted', false)
      if (error) throw calendarDbError('delete events', error)
    },
    restore: async (ids) => {
      const { error } = await table()
        .update(RESTORE_COLUMNS)
        .in('id', [...ids])
        .eq('household_id', householdId)
        .eq('is_deleted', true)
      if (error) throw calendarDbError('restore events', error)
    },
  }
}
