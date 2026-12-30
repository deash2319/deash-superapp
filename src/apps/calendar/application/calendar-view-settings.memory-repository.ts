import { DEFAULT_VIEW_SETTINGS, type ViewSettings } from '../domain/calendar-view-settings.entity'
import type { ViewSettingsRepository } from './calendar-view-settings.repository'

/** One person's view settings, held in memory for tests and the sample data. */
export const createMemoryViewSettingsRepository = (
  seed: ViewSettings = DEFAULT_VIEW_SETTINGS,
): ViewSettingsRepository => {
  let settings = seed
  return {
    load: async () => settings,
    save: async (change) => {
      settings = { ...settings, ...change }
    },
  }
}
