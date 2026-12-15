import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import { createSupabaseFeedbackContainer } from './feedback.container'

/**
 * The feedback use cases for this request, acting as the signed-in person in their household,
 * so row-level security decides what they can read and change. Throws when nobody is signed
 * in: pages are guarded by the proxy, but an action must never trust that it went through one.
 */
export const getSignedInFeedback = async () => {
  const viewer = await getViewer()
  if (!viewer.ok) {
    throw new Error(
      viewer.error === 'signed-out' ? 'feedback: not signed in' : 'feedback: not in a household',
    )
  }
  return createSupabaseFeedbackContainer(viewer.value)
}
