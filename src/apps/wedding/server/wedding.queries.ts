import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import type { Result } from '@/lib/result'
import type { WeddingError } from '../domain/wedding.constants'
import {
  createSupabaseWeddingContainer,
  type WeddingContainer,
  type WeddingOverview,
} from './wedding.container'

/**
 * Every data action starts here: the use cases on Supabase for whoever is signed in, in their
 * household, from the shared viewer (ADR-0015) with no read of its own. The browser never talks
 * to the database itself, and row-level security checks every query again.
 */
export const openWedding = async (): Promise<Result<WeddingContainer, WeddingError>> => {
  const viewer = await getViewer()
  if (!viewer.ok) return viewer
  const { client, householdId, userId } = viewer.value
  return { ok: true, value: createSupabaseWeddingContainer({ client, householdId, userId }) }
}

/**
 * The whole household planner, read on the server in the layout (ADR-0015). Everything in it is
 * shared by both of you and none of it depends on the phone's day, so it needs no time zone.
 * Null when nobody is signed in or they are in no household: the store then loads from the
 * browser and shows its usual state.
 */
export const loadWeddingStart = async (): Promise<WeddingOverview | null> => {
  const app = await openWedding()
  if (!app.ok) return null
  return app.value.getOverview()
}
