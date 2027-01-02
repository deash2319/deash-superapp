import { cleanCard } from '../domain/fitness-friend-card.entity'
import { safeFriendUrl, type FriendToday } from '../domain/fitness-friend-link.entity'
import type { FriendDeps } from './fitness-friend.ports'

/** Every friend's day, read from their own apps at the same time. Nothing of it is saved. */
export const readFriends =
  ({ friends, apps, allowLocal }: Pick<FriendDeps, 'friends' | 'apps' | 'allowLocal'>) =>
  async (): Promise<FriendToday[]> =>
    Promise.all(
      (await friends.listLinks()).map(async ({ id, name, url, theirKey }): Promise<FriendToday> => {
        const offline = { id, name, state: 'offline' as const }
        const address = safeFriendUrl(url, allowLocal)
        if (!address) return offline
        try {
          const reply = await apps.get(address, theirKey)
          if (reply.status === 401) return { id, name, state: 'ended' }
          if (reply.status !== 200) return offline
          const card = cleanCard(reply.data)
          return { id, name: card.name, state: card.away ? 'away' : 'ok', card }
        } catch {
          // Down, too slow, or an answer that is no card: all the same to the person.
          return offline
        }
      }),
    )
