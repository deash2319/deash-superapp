import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import { createSupabasePushContainer } from './push.container'

/**
 * The push use cases for this request, acting as the signed-in person in their household.
 * Throws when nobody is signed in: an action must never trust that it went through the proxy.
 */
export const getSignedInPush = async () => {
  const viewer = await getViewer()
  if (!viewer.ok) {
    throw new Error(
      viewer.error === 'signed-out' ? 'push: not signed in' : 'push: not in a household',
    )
  }
  return createSupabasePushContainer(viewer.value)
}
