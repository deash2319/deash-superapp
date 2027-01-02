import type { Result } from '@/lib/result'
import { friendName } from '../domain/fitness-friend-card.entity'
import { connectedSchema, readInvite, safeFriendUrl } from '../domain/fitness-friend-link.entity'
import { hashFriendSecret } from './fitness-friend-secret'
import type { FriendDeps } from './fitness-friend.ports'

export type JoinError = 'not-an-invite' | 'same-app' | 'invite-used' | 'no-answer'

/**
 * Uses a friend's invite, pasted whole or inside a chat message. Both apps swap keys, and both
 * people see each other from then on.
 */
export const joinFriend =
  ({ friends, apps, url, name, newSecret, allowLocal }: Omit<FriendDeps, 'now'>) =>
  async (pasted: string): Promise<Result<{ name: string }, JoinError>> => {
    const invite = readInvite(pasted)
    const theirs = safeFriendUrl(invite?.address, allowLocal)
    if (!invite || !theirs) return { ok: false, error: 'not-an-invite' }
    if (theirs === safeFriendUrl(url, allowLocal)) return { ok: false, error: 'same-app' }

    const mine = newSecret()
    const reply = await apps
      .post(theirs, { fc: 1, do: 'connect', invite: invite.code, name, url, key: mine })
      .catch(() => ({ status: 0, data: undefined }))
    if (reply.status === 410) return { ok: false, error: 'invite-used' }
    const connected = connectedSchema.safeParse(reply.data)
    if (reply.status !== 200 || !connected.success) return { ok: false, error: 'no-answer' }

    const friend = friendName(connected.data.name)
    const theirKey = connected.data.key
    try {
      await friends.addLink({
        name: friend,
        url: theirs,
        theirKey,
        myKeyHash: await hashFriendSecret(mine),
      })
    } catch (error) {
      // They already count us as a friend: undo that, so nobody is left half connected.
      await apps.post(theirs, { fc: 1, do: 'bye' }, theirKey).catch(() => {})
      throw error
    }
    return { ok: true, value: { name: friend } }
  }
