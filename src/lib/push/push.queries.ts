import 'server-only'
import { getSignedInUserId } from '@/lib/auth/signed-in-user'
import { createClient } from '@/lib/supabase/server'
import { createSupabasePushContainer } from './push.container'
import { findPushHouseholdId } from './push-subscription.supabase-repository'

/**
 * The push use cases for this request, acting as the signed-in person in their household.
 * Throws when nobody is signed in: an action must never trust that it went through the proxy.
 */
export const getSignedInPush = async () => {
  const userId = await getSignedInUserId()
  if (!userId) throw new Error('push: not signed in')
  const client = await createClient()
  const householdId = await findPushHouseholdId(client, userId)
  if (!householdId) throw new Error('push: not in a household')
  return createSupabasePushContainer({ client, householdId, userId })
}
