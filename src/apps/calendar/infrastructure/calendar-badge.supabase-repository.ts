import type { BadgeRepository } from '../application/calendar-badge.repository'
import {
  calendarDbError,
  UNIQUE_VIOLATION,
  type CalendarDb,
} from './calendar-household.supabase-repository'
import { BADGE_COLUMNS, toBadge, toBadgeChange, toBadgeInsert } from './calendar.mappers'

/** Who events are for, in `calendar.badges`. Badges are never deleted in the app. */
export const createSupabaseBadgeRepository = ({
  client,
  householdId,
}: Pick<CalendarDb, 'client' | 'householdId'>): BadgeRepository => {
  const table = () => client.schema('calendar').from('badges')
  return {
    listLive: async () => {
      const { data, error } = await table()
        .select(BADGE_COLUMNS)
        .eq('household_id', householdId)
        .eq('is_deleted', false)
        .order('position')
      if (error) throw calendarDbError('list badges', error)
      return data.map(toBadge)
    },
    add: async (badge) => {
      const { error } = await table().insert(toBadgeInsert(badge, householdId))
      // Both phones may set up badges at the same moment; the database keeps one per person.
      if (error && error.code !== UNIQUE_VIOLATION) throw calendarDbError('add badge', error)
    },
    update: async (badge) => {
      const { error } = await table()
        .update(toBadgeChange(badge))
        .eq('id', badge.id)
        .eq('household_id', householdId)
        .eq('is_deleted', false)
      if (error) throw calendarDbError('save badge', error)
    },
  }
}
