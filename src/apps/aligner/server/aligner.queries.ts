import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import { geminiPhotoComparer } from './aligner.ai'
import { createSupabaseAlignerContainer, type AlignerStart } from './aligner.container'

/**
 * The use cases for this request, acting as the signed-in person in their household, so
 * row-level security decides what they can read and change. Throws when nobody is signed in:
 * pages are guarded by the proxy, but an action must never trust that it went through one.
 */
export const getSignedInAligner = async () => {
  const viewer = await getViewer()
  if (!viewer.ok) {
    throw new Error(
      viewer.error === 'signed-out' ? 'aligner: not signed in' : 'aligner: not in a household',
    )
  }
  return createSupabaseAlignerContainer(viewer.value, geminiPhotoComparer)
}

/**
 * The first screen's data, read on the server in the layout (ADR-0015) so the app opens ready:
 * your own treatment and someone else's in the household, read side by side. No photo is
 * signed here; the Photos screens ask when they show. Null for someone signed out or in no
 * household, so the phone loads as before and shows the same state it always has.
 */
export const loadAlignerStart = async (): Promise<AlignerStart | null> => {
  const viewer = await getViewer()
  if (!viewer.ok) return null
  const app = createSupabaseAlignerContainer(viewer.value, geminiPhotoComparer)
  const [own, shared] = await Promise.all([
    app.getOverview(),
    // Viewing is extra: if it fails, your own treatment, or setting one up, still opens.
    app.getSharedOverview().catch((error: unknown) => {
      console.error('aligner: loading shared treatment failed', error)
      return null
    }),
  ])
  return { own, shared }
}
