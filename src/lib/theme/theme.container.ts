import { loadThemeChoice } from './theme-load-choice.use-case'
import { createSupabaseThemeRepository, type ThemeDb } from './theme-preference.supabase-repository'
import { saveThemeChoice } from './theme-save-choice.use-case'
import type { ThemePreferenceRepository } from './theme.ports'

/** Composition root: reading and saving one person's light/dark choices. */
export const createThemeContainer = (prefs: ThemePreferenceRepository) => ({
  load: loadThemeChoice({ prefs }),
  save: saveThemeChoice({ prefs }),
})

export type ThemeContainer = ReturnType<typeof createThemeContainer>

/** The real thing, acting as the signed-in person so RLS keeps each choice their own. */
export const createSupabaseThemeContainer = (db: ThemeDb) =>
  createThemeContainer(createSupabaseThemeRepository(db))
