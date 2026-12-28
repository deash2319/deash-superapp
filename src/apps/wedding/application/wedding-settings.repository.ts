import type { WeddingSettings } from '../domain/wedding-settings.entity'

/** The household's one settings row. */
export type SettingsRepository = {
  /** Null until settings are first saved. */
  find: () => Promise<WeddingSettings | null>
  save: (settings: WeddingSettings) => Promise<void>
}
