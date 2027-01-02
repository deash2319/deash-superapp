import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { newFriendSecret } from '../application/fitness-friend-secret'
import { firstName } from '../domain/fitness-friend-sharing.entity'
import { createSupabaseFriendDoor } from '../infrastructure/fitness-friend.supabase-repository'
import { findPersonName } from '../infrastructure/fitness-friend-day.supabase-repository'
import { loadOwnCard, type LoadFriendFood } from './fitness-friend-card.queries'
import { createFriendDoor } from './fitness-friend-door'

/**
 * Answers a friend's app. Nobody is signed in, so this uses the service role, as the scheduled
 * jobs do. It reads for one person only, whom the friend's key or invite led to (ADR-0029).
 */
export const answerFriendApp = (request: Request, loadFood: LoadFriendFood): Promise<Response> => {
  const client = createAdminClient()
  const door = createSupabaseFriendDoor(client)
  return createFriendDoor({
    door,
    nameOf: async ({ personId }) => firstName(await findPersonName(client, personId)),
    cardOf: async (owner) =>
      loadOwnCard({ client, owner, sharing: await door.loadSharing(owner), loadFood }),
    newSecret: newFriendSecret,
  })(request)
}
