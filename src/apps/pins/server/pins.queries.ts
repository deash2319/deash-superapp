import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import type { Result } from '@/lib/result'
import type { PinsOverview } from '../application/pins-get-overview.use-case'
import type { PinsError } from '../domain/pins.constants'
import { createSupabasePinsContainer, type PinsContainer } from './pins.container'
import { pinsServices } from './pins.services'

/**
 * Every data action starts here: the use cases on Supabase for whoever is signed in, in their
 * household, from the shared viewer (ADR-0015). Row-level security checks every query again.
 */
export const openPins = async (): Promise<Result<PinsContainer, PinsError>> => {
  const viewer = await getViewer()
  if (!viewer.ok) return viewer
  return { ok: true, value: createSupabasePinsContainer(viewer.value, pinsServices) }
}

/** All of Places, read on the server in the layout; null when nobody is signed in. */
export const loadPinsStart = async (): Promise<PinsOverview | null> => {
  const app = await openPins()
  return app.ok ? app.value.getOverview() : null
}
