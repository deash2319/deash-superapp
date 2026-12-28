import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import { createSupabaseThemeContainer } from './theme.container'

/**
 * The theme use cases for this request, acting as the signed-in person in their household,
 * or null when nobody is signed in (the sign-in screen loads themes too) or they have no household.
 */
export const getSignedInTheme = async () => {
  const viewer = await getViewer()
  return viewer.ok ? createSupabaseThemeContainer(viewer.value) : null
}
