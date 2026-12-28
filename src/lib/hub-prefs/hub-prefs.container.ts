import { loadHubPrefs } from './hub-prefs-load.use-case'
import { saveHubLook } from './hub-prefs-save-look.use-case'
import { saveHubWidgets } from './hub-prefs-save-widgets.use-case'
import type { HubPrefsRepository } from './hub-prefs.ports'
import { createSupabaseHubPrefsRepository, type HubPrefsDb } from './hub-prefs.supabase-repository'

/** Composition root: reading and saving one person's hub settings. */
export const createHubPrefsContainer = (prefs: HubPrefsRepository) => ({
  load: loadHubPrefs({ prefs }),
  saveLook: saveHubLook({ prefs }),
  saveWidgets: saveHubWidgets({ prefs }),
})

/** The real thing, acting as the signed-in person so RLS keeps the settings their own. */
export const createSupabaseHubPrefsContainer = (db: HubPrefsDb) =>
  createHubPrefsContainer(createSupabaseHubPrefsRepository(db))
