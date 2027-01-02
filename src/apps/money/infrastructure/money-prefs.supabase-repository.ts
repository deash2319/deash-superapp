import {
  accentsFrom,
  withAccents,
  type AccentChanges,
  type Accents,
} from '../domain/money-accent.entity'
import type { MoneyDb } from './money-rows.supabase-repository'
import { unwrap } from './money-rows.supabase-repository'

const UNIQUE_VIOLATION = '23505'

/**
 * What this person set for Money, on their Money row in `core.user_app_prefs`: their time zone, so
 * card reminders come at 9 AM where they are, and their colours. Their light or dark choice is on
 * the same row and has its own way in (`src/lib/theme`). RLS stops writes to the other person's row.
 */
export const createSupabaseMoneyPrefsRepository = ({ client, householdId, userId }: MoneyDb) => {
  const table = () => client.schema('core').from('user_app_prefs')
  const update = async (changes: Record<string, unknown>) => {
    const data = unwrap(
      await table()
        .update(changes)
        .eq('household_id', householdId)
        .eq('user_id', userId)
        .eq('app_slug', 'money')
        .eq('is_deleted', false)
        .select('id'),
      'save settings',
    ) as unknown[] | null
    return (data ?? []).length > 0
  }
  const save = async (changes: Record<string, unknown>) => {
    if (await update(changes)) return
    const response = await table().insert({
      household_id: householdId,
      app_slug: 'money',
      ...changes,
    })
    // Picking light or dark at the same moment may have just added the row.
    if (response.error?.code === UNIQUE_VIOLATION) await update(changes)
    else unwrap(response, 'add settings')
  }
  return {
    saveTimeZone: (timeZone: string) => save({ time_zone: timeZone }),
    /** Answers the picks as they are now, with what was changed on another device too. */
    saveAccents: async (changes: AccentChanges): Promise<Accents> => {
      const row = unwrap(
        await table()
          .select('accents')
          .eq('household_id', householdId)
          .eq('user_id', userId)
          .eq('app_slug', 'money')
          .eq('is_deleted', false)
          .maybeSingle(),
        'read colours',
      ) as { accents?: unknown } | null
      const accents = withAccents(accentsFrom(row?.accents), changes)
      await save({ accents })
      return accents
    },
  }
}
