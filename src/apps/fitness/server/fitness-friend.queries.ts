import 'server-only'
import type { Friend } from '../domain/fitness-friend-link.entity'
import type { FriendSharing } from '../domain/fitness-friend-sharing.entity'
import { getSignedInFriends } from './fitness-friend.container'

/** What the Friends page opens on: names and switches. Friends' days are read after it shows. */
export type FriendsStart = {
  /** Whose page this is, so a shared device never shows one person's friends to the other. */
  viewerId: string
  friends: Friend[]
  sharing: FriendSharing
}

/** Null when signed out. It asks no friend's app, so the page never waits for one. */
export const loadFriendsStart = async (): Promise<FriendsStart | null> => {
  const app = await getSignedInFriends()
  if (!app) return null
  const [friends, sharing] = await Promise.all([app.listFriends(), app.getSharing()])
  return { viewerId: app.viewerId, friends, sharing }
}
