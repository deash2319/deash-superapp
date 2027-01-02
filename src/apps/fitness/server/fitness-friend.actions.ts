'use server'

import { z } from 'zod'
import type { Result } from '@/lib/result'
import { getPhoneTimeZone } from '@/lib/time-zone/phone-time-zone'
import type { JoinError } from '../application/fitness-join-friend.use-case'
import type { FriendToday } from '../domain/fitness-friend-link.entity'
import type { FriendSharing } from '../domain/fitness-friend-sharing.entity'
import { getSignedInFriends } from './fitness-friend.container'

type Friends = NonNullable<Awaited<ReturnType<typeof getSignedInFriends>>>

/** Every action takes the person from their session, never from what was sent. */
const asMe = async <T, E>(
  run: (app: Friends) => Promise<Result<T, E>>,
): Promise<Result<T, E | 'signed-out'>> => {
  const app = await getSignedInFriends()
  return app ? run(app) : { ok: false, error: 'signed-out' }
}

/** Every friend's day, asked from their apps now. */
export const readFriendsAction = async (): Promise<Result<FriendToday[], 'signed-out'>> =>
  asMe(async (app) => {
    const [value] = await Promise.all([
      app.readFriends(),
      // Opening this page is when a phone can say where my own day is.
      getPhoneTimeZone().then(app.keepTimeZone),
    ])
    return { ok: true, value }
  })

/** A new invite link. */
export const inviteFriendAction = async (): Promise<Result<string, 'signed-out'>> =>
  asMe(async (app) => ({ ok: true, value: await app.invite() }))

/** Uses an invite a friend sent. */
export const joinFriendAction = async (
  pasted: unknown,
): Promise<Result<{ name: string }, JoinError | 'signed-out'>> =>
  asMe(async (app) => {
    const text = z.string().max(5_000).safeParse(pasted)
    return text.success ? app.join(text.data) : { ok: false, error: 'not-an-invite' }
  })

export const removeFriendAction = async (
  id: unknown,
): Promise<Result<null, 'invalid-input' | 'signed-out'>> =>
  asMe(async (app) => {
    const friendId = z.uuid().safeParse(id)
    if (!friendId.success) return { ok: false, error: 'invalid-input' }
    await app.remove(friendId.data)
    return { ok: true, value: null }
  })

/** Saves what friends may see. */
export const saveSharingAction = async (
  sharing: unknown,
): Promise<Result<FriendSharing, 'invalid-input' | 'signed-out'>> =>
  asMe((app) => app.saveSharing(sharing))
