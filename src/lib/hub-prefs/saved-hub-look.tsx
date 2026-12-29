import 'server-only'
import { Suspense } from 'react'
import { HubLookKeeper } from './hub-look-keeper'
import { getHubPrefs } from './hub-prefs.queries'

const ReadLook = async () => <HubLookKeeper saved={(await getHubPrefs())?.look ?? null} />

/**
 * Takes over the look saved for the person signed in, once it has been read. The hub and the apps
 * both have it, so an app opened from its own icon follows a change made on the hub (ADR-0026).
 */
export const SavedHubLook = () => (
  <Suspense fallback={null}>
    <ReadLook />
  </Suspense>
)
