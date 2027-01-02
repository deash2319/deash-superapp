import 'server-only'
import { headers } from 'next/headers'
import { friendApps } from '@/integrations/friends/friend-apps'
import { getViewer } from '@/lib/auth/viewer'
import { createAdminClient } from '@/lib/supabase/admin'
import { newFriendSecret } from '../application/fitness-friend-secret'
import { inviteFriend } from '../application/fitness-invite-friend.use-case'
import { joinFriend } from '../application/fitness-join-friend.use-case'
import { readFriends } from '../application/fitness-read-friends.use-case'
import { removeFriend } from '../application/fitness-remove-friend.use-case'
import { getSharing, keepTimeZone, saveSharing } from '../application/fitness-save-sharing.use-case'
import type { Friend } from '../domain/fitness-friend-link.entity'
import { firstName } from '../domain/fitness-friend-sharing.entity'
import {
  createSupabaseFriendDoor,
  createSupabaseFriends,
} from '../infrastructure/fitness-friend.supabase-repository'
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

/**
 * This app's address for friends' apps, which they remember. Vercel names the production address
 * itself, so an invite made from a one-off deployment address still points to the lasting one.
 */
export const friendsAddress = async () => {
  const lasting = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (lasting) return `https://${lasting}/api/friends`
  const host = (await headers()).get('host') ?? 'localhost:3000'
  return `${host.startsWith('localhost') ? 'http' : 'https'}://${host}/api/friends`
}

/**
 * The friend use cases for whoever is signed in, with their own session, so RLS keeps one person's
 * friends from the other (ADR-0008). Null when nobody is signed in or they have no household.
 */
export const getSignedInFriends = async () => {
  const viewer = await getViewer()
  if (!viewer.ok) return null
  const { client, householdId, userId } = viewer.value
  const owner = { personId: userId, householdId }
  const friends = createSupabaseFriends(client, { householdId, userId })
  const deps = { friends, apps: friendApps, now: () => new Date(), newSecret: newFriendSecret }
  return {
    viewerId: userId,
    /** Friends by name alone: their addresses and keys stay on the server. */
    listFriends: async () =>
      (await friends.listLinks()).map(({ id, name }): Friend => ({ id, name })),
    readFriends: readFriends(deps),
    invite: async () => inviteFriend({ ...deps, url: await friendsAddress() })(),
    join: async (pasted: string) => {
      const [url, name] = await Promise.all([friendsAddress(), findPersonName(client, userId)])
      return joinFriend({ ...deps, url, name: firstName(name) })(pasted)
    },
    remove: removeFriend(deps),
    getSharing: getSharing(deps),
    saveSharing: saveSharing(deps),
    keepTimeZone: keepTimeZone(deps),
    /** My card as friends get it right now. */
    previewCard: async (loadFood: LoadFriendFood) =>
      loadOwnCard({ client, owner, sharing: await friends.loadSharing(), loadFood }),
  }
}
