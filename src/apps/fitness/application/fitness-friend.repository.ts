import type { FriendLink, FriendOwner } from '../domain/fitness-friend-link.entity'
import type { FriendSharing } from '../domain/fitness-friend-sharing.entity'

/** What someone shares, and where their day is when a friend's app asks. */
export type SavedSharing = FriendSharing & { timeZone: string }

/** A friend to save: how we open their card, and the hash of the key that opens ours. */
export type NewFriendLink = Omit<FriendLink, 'id'> & { myKeyHash: string }

/**
 * One person's friends, invites and switches. Private: only ever the signed-in person's own, read
 * with their session (ADR-0008).
 */
export type FriendRepository = {
  listLinks: () => Promise<FriendLink[]>
  addLink: (link: NewFriendLink) => Promise<void>
  /** A soft delete that wipes both keys, so the link opens nothing from then on (ADR-0029). */
  removeLink: (id: string) => Promise<void>
  saveInvite: (invite: { codeHash: string; expiresAt: Date }) => Promise<void>
  /** Null for someone who never chose: nothing is shared. */
  loadSharing: () => Promise<SavedSharing | null>
  /** Changes only what is given. */
  saveSharing: (change: Partial<SavedSharing>) => Promise<void>
}

/** The link a friend's key opens, and whose it is. */
export type OpenedLink = FriendOwner & { linkId: string }

/**
 * What a friend's app can reach, with nobody signed in. It starts from a secret in every case: a
 * key that matches one link, or an invite's code (ADR-0029).
 */
export type FriendDoorRepository = {
  findByKeyHash: (hash: string) => Promise<OpenedLink | null>
  /**
   * In one transaction: takes the invite and saves the friend. Null, and nothing saved, when the
   * invite is unknown, used or expired.
   */
  acceptInvite: (codeHash: string, link: NewFriendLink) => Promise<FriendOwner | null>
  /** The friend said goodbye: the same soft delete as `removeLink`. */
  closeLink: (link: OpenedLink) => Promise<void>
  loadSharing: (owner: FriendOwner) => Promise<SavedSharing | null>
}
