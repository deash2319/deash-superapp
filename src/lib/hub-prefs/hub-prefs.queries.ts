import 'server-only'
import { cache } from 'react'
import { getViewer } from '@/lib/auth/viewer'
import type { HubPrefs } from './hub-prefs.entity'
import { createSupabaseHubPrefsContainer } from './hub-prefs.container'

/** The hub settings use cases for this request, or null when nobody is signed in. */
export const getSignedInHubPrefs = async () => {
  const viewer = await getViewer()
  return viewer.ok ? createSupabaseHubPrefsContainer(viewer.value) : null
}

/**
 * The person's hub settings, read once per request for the layout and the home page. Null when
 * nobody is signed in or the read failed: the page then shows the starting home, because a
 * missing preference should never keep the hub from opening.
 */
export const getHubPrefs = cache(async (): Promise<HubPrefs | null> => {
  const app = await getSignedInHubPrefs()
  if (!app) return null
  try {
    return await app.load()
  } catch (error) {
    console.error('getHubPrefs failed', error instanceof Error ? error.message : error)
    return null
  }
})
