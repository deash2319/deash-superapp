import type { FriendCard } from '../domain/fitness-friend-card.entity'
import {
  inviteFriendAction,
  joinFriendAction,
  readFriendsAction,
  removeFriendAction,
  saveSharingAction,
} from './fitness-friend.actions'

/** The server's part of the Friends page, as the browser sees it. */
export type FriendsApp = {
  read: typeof readFriendsAction
  invite: typeof inviteFriendAction
  join: (pasted: string) => ReturnType<typeof joinFriendAction>
  remove: (id: string) => ReturnType<typeof removeFriendAction>
  saveSharing: typeof saveSharingAction
  /** My own card as friends get it, or null when it could not be made. */
  preview: () => Promise<FriendCard | null>
}

/**
 * The live page: every call is a server action. The preview comes from the route, because it also
 * needs Macros, which Fitness does not know.
 */
export const liveFriends = (preview: FriendsApp['preview']): FriendsApp => ({
  read: () => readFriendsAction(),
  invite: () => inviteFriendAction(),
  join: (pasted) => joinFriendAction(pasted),
  remove: (id) => removeFriendAction(id),
  saveSharing: (sharing) => saveSharingAction(sharing),
  preview,
})
