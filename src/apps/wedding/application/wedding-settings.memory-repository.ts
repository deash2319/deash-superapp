import type { WeddingSettings } from '../domain/wedding-settings.entity'
import type { SettingsRepository } from './wedding-settings.repository'

/** Settings held in memory, for tests and the sample data. */
export const createMemorySettingsRepository = (
  seed: WeddingSettings | null = null,
): SettingsRepository => {
  let saved = seed
  return {
    find: async () => saved,
    save: async (settings) => {
      saved = settings
    },
  }
}
