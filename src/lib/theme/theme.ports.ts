import type { ThemeChoice } from './theme.entity'

/** The signed-in person's own light/dark choices, one per app (`core.user_app_prefs`). */
export type ThemePreferenceRepository = {
  /** Their saved choice for one app, or null when they have never picked one. */
  find: (appSlug: string) => Promise<ThemeChoice | null>
  /** Saves their choice for one app, adding the app's row when it has none yet. */
  save: (appSlug: string, choice: ThemeChoice) => Promise<void>
}
