'use server'

import type { Result } from '@/lib/result'
import { widgetListSchema } from '@/lib/hub-widgets/hub-widget.entity'
import { hubLookChangeSchema, hubScreenSchema, type HubPrefsError } from './hub-prefs.entity'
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

/** Keeps the signed-in person's widgets for one screen; null goes back to the starting page. */
export const saveHubWidgets = async (
  screen: unknown,
  widgets: unknown,
): Promise<Result<null, HubPrefsError>> => {
  const parsedScreen = hubScreenSchema.safeParse(screen)
  const parsedWidgets = widgetListSchema.nullable().safeParse(widgets)
  if (!parsedScreen.success || !parsedWidgets.success) return { ok: false, error: 'invalid-input' }
  const app = await getSignedInHubPrefs()
  if (!app) return { ok: false, error: 'signed-out' }
  return app.saveWidgets(parsedScreen.data, parsedWidgets.data)
}
