import type { Result } from '@/lib/result'
import {
  friendSharingSchema,
  NOTHING_SHARED,
  type FriendSharing,
} from '../domain/fitness-friend-sharing.entity'
import type { FriendRepository } from './fitness-friend.repository'

type SharingDeps = { friends: FriendRepository }

/** What the person lets friends see; nothing until they choose. */
export const getSharing =
  ({ friends }: SharingDeps) =>
  async (): Promise<FriendSharing> => {
    const saved = await friends.loadSharing()
    return saved ? { isPaused: saved.isPaused, items: saved.items } : NOTHING_SHARED
  }

/** Saves the switches. Friends' apps see the change the next time they ask. */
export const saveSharing =
  ({ friends }: SharingDeps) =>
  async (sharing: unknown): Promise<Result<FriendSharing, 'invalid-input'>> => {
    const parsed = friendSharingSchema.safeParse(sharing)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    await friends.saveSharing(parsed.data)
    return { ok: true, value: parsed.data }
  }

/**
 * Remembers where the person's day is, from the phone in their hand, for when a friend's app asks
 * and no phone is there to say. Writes only when it changed.
 */
export const keepTimeZone =
  ({ friends }: SharingDeps) =>
  async (timeZone: string | null): Promise<void> => {
    if (!timeZone) return
    const saved = await friends.loadSharing()
    if (saved?.timeZone !== timeZone) await friends.saveSharing({ timeZone })
  }
