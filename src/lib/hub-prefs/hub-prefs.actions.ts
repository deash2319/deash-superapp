'use server'

import type { Result } from '@/lib/result'
import { hubLookChangeSchema, type HubPrefsError } from './hub-prefs.entity'
import { getSignedInHubPrefs } from './hub-prefs.queries'

// Anyone can call an action directly, so it checks its input first, then who is signed in.

/** Keeps a change to how the signed-in person's hub looks. */
export const saveHubLook = async (change: unknown): Promise<Result<null, HubPrefsError>> => {
  const parsed = hubLookChangeSchema.safeParse(change)
  if (!parsed.success) return { ok: false, error: 'invalid-input' }
  const app = await getSignedInHubPrefs()
  if (!app) return { ok: false, error: 'signed-out' }
  return app.saveLook(parsed.data)
}
