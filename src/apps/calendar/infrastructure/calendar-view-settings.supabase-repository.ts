import { z } from 'zod'
import type { ViewSettingsRepository } from '../application/calendar-view-settings.repository'
import { DEFAULT_VIEW_SETTINGS } from '../domain/calendar-view-settings.entity'
import { LAPTOP_LAYOUTS } from '../domain/calendar.constants'
import type { CalendarDb } from './calendar-household.supabase-repository'
import { createOwnPrefs } from './calendar-own-prefs.supabase-repository'

const rowSchema = z.object({
  laptop_layout: z.enum(LAPTOP_LAYOUTS),
  shows_free_evenings: z.boolean(),
})

/** The person's view settings, on their own Calendar row (`createOwnPrefs`). */
export const createSupabaseViewSettingsRepository = (
  db: Pick<CalendarDb, 'client' | 'householdId' | 'userId'>,
): ViewSettingsRepository => {
  const prefs = createOwnPrefs(db)
  return {
    load: async () => {
      const row = await prefs.read('laptop_layout, shows_free_evenings', 'view settings')
      if (!row) return DEFAULT_VIEW_SETTINGS
      const { laptop_layout, shows_free_evenings } = rowSchema.parse(row)
      return { laptopLayout: laptop_layout, showsFreeEvenings: shows_free_evenings }
    },
    save: ({ laptopLayout, showsFreeEvenings }) =>
      prefs.write(
        {
          ...(laptopLayout === undefined ? {} : { laptop_layout: laptopLayout }),
          ...(showsFreeEvenings === undefined ? {} : { shows_free_evenings: showsFreeEvenings }),
        },
        'view settings',
      ),
  }
}
