import {
  calendarDbError,
  UNIQUE_VIOLATION,
  type CalendarDb,
} from './calendar-household.supabase-repository'

/**
 * The person's own Calendar row in `core.user_app_prefs`, which holds their light or dark choice,
 * time zone and view settings. RLS stops writes to the other person's row; reads name the person,
 * because a household can read both.
 */
export const createOwnPrefs = ({
  client,
  householdId,
  userId,
}: Pick<CalendarDb, 'client' | 'householdId' | 'userId'>) => {
  const table = () => client.schema('core').from('user_app_prefs')

  const update = async (values: Record<string, unknown>, what: string) => {
    const { data, error } = await table()
      .update(values)
      .eq('household_id', householdId)
      .eq('user_id', userId)
      .eq('app_slug', 'calendar')
      .eq('is_deleted', false)
      .select('id')
    if (error) throw calendarDbError(`save ${what}`, error)
    return data.length > 0
  }

  return {
    /** These columns of the row; null when the person has none yet. */
    read: async (columns: string, what: string): Promise<unknown> => {
      const { data, error } = await table()
        .select(columns)
        .eq('household_id', householdId)
        .eq('user_id', userId)
        .eq('app_slug', 'calendar')
        .eq('is_deleted', false)
        .limit(1)
      if (error) throw calendarDbError(`read ${what}`, error)
      return data?.[0] ?? null
    },
    /** Changes the row, or adds it with these values when there is none. */
    write: async (values: Record<string, unknown>, what: string) => {
      if (await update(values, what)) return
      const { error } = await table().insert({
        household_id: householdId,
        app_slug: 'calendar',
        ...values,
      })
      // Picking light or dark at the same moment may have just added the row.
      if (error?.code === UNIQUE_VIOLATION) await update(values, what)
      else if (error) throw calendarDbError(`add ${what}`, error)
    },
  }
}
