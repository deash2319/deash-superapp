import 'server-only'
import { getSignedInUserId } from '@/lib/auth/signed-in-user'
import { createClient } from '@/lib/supabase/server'
import { createSupabaseFeedbackContainer } from './feedback.container'
import { findFeedbackHouseholdId } from './feedback-note.supabase-repository'

/**
 * The feedback use cases for this request, acting as the signed-in person in their household,
 * so row-level security decides what they can read and change. Throws when nobody is signed
 * in: pages are guarded by the proxy, but an action must never trust that it went through one.
 */
export const getSignedInFeedback = async () => {
  const userId = await getSignedInUserId()
  if (!userId) throw new Error('feedback: not signed in')
  const client = await createClient()
  const householdId = await findFeedbackHouseholdId(client, userId)
  if (!householdId) throw new Error('feedback: not in a household')
  return createSupabaseFeedbackContainer({ client, householdId, userId })
}
