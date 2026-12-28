import type { MoneyDb } from './money-rows.supabase-repository'
import { unwrap } from './money-rows.supabase-repository'

const UNIQUE_VIOLATION = '23505'

/**
 * The person's time zone on their Money row in `core.user_app_prefs`, which also holds their
 * light or dark choice, so card reminders come at 9 AM where they are. RLS stops writes to the
 * other person's row.
 */
export const createSupabaseMoneyTimeZoneRepository = ({ client, householdId, userId }: MoneyDb) => {
  const table = () => client.schema('core').from('user_app_prefs')
  const update = async (timeZone: string) => {
    const data = unwrap(
      await table()
        .update({ time_zone: timeZone })
        .eq('household_id', householdId)
        .eq('user_id', userId)
        .eq('app_slug', 'money')
        .eq('is_deleted', false)
        .select('id'),
      'save time zone',
    ) as unknown[] | null
    return (data ?? []).length > 0
  }
  return {
    save: async (timeZone: string) => {
      if (await update(timeZone)) return
      const response = await table().insert({
        household_id: householdId,
        app_slug: 'money',
        time_zone: timeZone,
      })
      // Picking light or dark at the same moment may have just added the row.
      if (response.error?.code === UNIQUE_VIOLATION) await update(timeZone)
      else unwrap(response, 'add time zone')
    },
  }
}
