import type { SettingsRepository } from '../application/wedding-settings.repository'
import { fromSettings, SETTINGS_COLUMNS, toSettings } from './wedding.mappers'
import { throwIfFailed, type WeddingSupabaseContext } from './wedding-row.supabase-repository'

/** The household's one live row in `wedding.settings`: changed in place once it exists. */
export const createSupabaseSettingsRepository = ({
  client,
  householdId,
}: WeddingSupabaseContext): SettingsRepository => {
  const table = () => client.schema('wedding').from('settings')

  const findRow = async () => {
    const { data, error } = await table()
      .select(SETTINGS_COLUMNS)
      .eq('household_id', householdId)
      .eq('is_deleted', false)
      .maybeSingle()
    throwIfFailed(error)
    return data as { id: string } | null
  }

  return {
    find: async () => {
      const row = await findRow()
      return row ? toSettings(row) : null
    },

    save: async (settings) => {
      const row = await findRow()
      const { error } = row
        ? await table().update(fromSettings(settings)).eq('id', row.id)
        : await table().insert({
            ...fromSettings(settings),
            id: crypto.randomUUID(),
            household_id: householdId,
          })
      throwIfFailed(error)
    },
  }
}
