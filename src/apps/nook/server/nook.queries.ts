import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import type { Result } from '@/lib/result'
import type { NookOverview } from '../application/nook-get-overview.use-case'
import type { NookError } from '../domain/nook.constants'
import { createSupabaseNookContainer, type NookContainer } from './nook.container'

/**
 * Every data action starts here: the use cases on Supabase for whoever is signed in, in their
 * household, from the shared viewer (ADR-0015). Row-level security checks every query again.
 */
export const openNook = async (): Promise<Result<NookContainer, NookError>> => {
  const viewer = await getViewer()
  if (!viewer.ok) return viewer
  const { client, householdId, userId } = viewer.value
  return { ok: true, value: createSupabaseNookContainer({ client, householdId, userId }) }
}

/** Both libraries, read on the server in the layout; null when nobody is signed in. */
export const loadNookStart = async (): Promise<NookOverview | null> => {
  const app = await openNook()
  return app.ok ? app.value.getOverview() : null
}
