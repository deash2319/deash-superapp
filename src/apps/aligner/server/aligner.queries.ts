import 'server-only'
import { getSignedInUserId } from '@/lib/auth/signed-in-user'
import { createClient } from '@/lib/supabase/server'
import { findAlignerHouseholdId } from '../infrastructure/aligner-household.supabase-repository'
import { geminiPhotoComparer } from './aligner.ai'
import { createSupabaseAlignerContainer } from './aligner.container'

/**
 * The use cases for this request, acting as the signed-in person in their household, so
 * row-level security decides what they can read and change. Throws when nobody is signed in:
 * pages are guarded by the proxy, but an action must never trust that it went through one.
 */
export const getSignedInAligner = async () => {
  const userId = await getSignedInUserId()
  if (!userId) throw new Error('aligner: not signed in')
  const client = await createClient()
  const householdId = await findAlignerHouseholdId(client, userId)
  if (!householdId) throw new Error('aligner: not in a household')
  return createSupabaseAlignerContainer({ client, householdId, userId }, geminiPhotoComparer)
}
