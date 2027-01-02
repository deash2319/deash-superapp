import { INVITE_DAYS } from '../domain/fitness-friend-link.entity'
import { hashFriendSecret } from './fitness-friend-secret'
import type { FriendDeps } from './fitness-friend.ports'

const DAY_MS = 86_400_000

/** A link to send to one friend. It works once, for 7 days; only its hash is kept. */
export const inviteFriend =
  ({ friends, url, now, newSecret }: Pick<FriendDeps, 'friends' | 'url' | 'now' | 'newSecret'>) =>
  async (): Promise<string> => {
    const code = newSecret()
    await friends.saveInvite({
      codeHash: await hashFriendSecret(code),
      expiresAt: new Date(now().getTime() + INVITE_DAYS * DAY_MS),
    })
    // After a #, so a browser that opens the link never sends the code anywhere.
    return `${url}#${code}`
  }
