import type { FriendCard } from '../domain/fitness-friend-card.entity'
import type { FriendOwner } from '../domain/fitness-friend-link.entity'
import type { FriendRepository } from './fitness-friend.repository'

/** What came back from a friend's app; `data` only with a 200. */
export type FriendReply = { status: number; data?: unknown }

/**
 * Talks to friends' apps. Implementations never follow a redirect, wait a few seconds at most and
 * stop reading a reply that is too big; they throw when the app cannot be reached.
 */
export type FriendApps = {
  get: (url: string, key: string) => Promise<FriendReply>
  post: (url: string, data: object, key?: string) => Promise<FriendReply>
}

/** What the signed-in person's friend use cases run with. */
export type FriendDeps = {
  friends: FriendRepository
  apps: FriendApps
  /** This app's own public address for cards; friends' apps remember it. */
  url: string
  /** The name friends see. */
  name: string
  now: () => Date
  newSecret: () => string
  /** Tests only: both apps are on this computer. */
  allowLocal?: boolean
}

/** Someone's card for today, holding only what they switched on. */
export type CardOf = (owner: FriendOwner) => Promise<FriendCard>
