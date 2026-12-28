import { DEFAULT_HUB_PREFS, type HubPrefs } from './hub-prefs.entity'
import type { HubPrefsRepository } from './hub-prefs.ports'

/** The person's hub settings; the defaults when they never changed anything. */
export const loadHubPrefs =
  ({ prefs }: { prefs: HubPrefsRepository }) =>
  async (): Promise<HubPrefs> =>
    (await prefs.find()) ?? DEFAULT_HUB_PREFS
