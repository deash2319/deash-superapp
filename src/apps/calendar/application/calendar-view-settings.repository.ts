import type { ViewSettings, ViewSettingsChange } from '../domain/calendar-view-settings.entity'

/** One person's own view settings. */
export type ViewSettingsRepository = {
  load: () => Promise<ViewSettings>
  /** Saves what changed and leaves the rest as it was. */
  save: (change: ViewSettingsChange) => Promise<void>
}
