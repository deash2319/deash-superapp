import type { HubLookChange, HubPrefs } from './hub-prefs.entity'

/** The signed-in person's own hub settings (`core.hub_prefs`), one live row each. */
export type HubPrefsRepository = {
  /** Null when they have never changed anything. */
  find: () => Promise<HubPrefs | null>
  /** Saves only the parts given, so a phone and a laptop never overwrite each other. */
  saveLook: (change: HubLookChange) => Promise<void>
}
