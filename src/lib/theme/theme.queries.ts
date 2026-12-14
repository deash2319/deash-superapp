import 'server-only'
import { getSignedInUserId } from '@/lib/auth/signed-in-user'
import { createClient } from '@/lib/supabase/server'
import { createSupabaseThemeContainer } from './theme.container'
import { findThemeHouseholdId } from './theme-preference.supabase-repository'

/**
 * The theme use cases for this request, acting as the signed-in person in their household,
 * or null when nobody is signed in (the sign-in screen loads themes too) or they have no household.
 */
export const getSignedInTheme = async () => {
  const userId = await getSignedInUserId()
  if (!userId) return null
  const client = await createClient()
  const householdId = await findThemeHouseholdId(client, userId)
  if (!householdId) return null
  return createSupabaseThemeContainer({ client, householdId, userId })
}
