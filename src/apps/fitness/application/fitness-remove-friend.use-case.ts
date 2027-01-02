import { safeFriendUrl } from '../domain/fitness-friend-link.entity'
import type { FriendDeps } from './fitness-friend.ports'

/**
 * Removes a friend here first, so their key stops working even if their app is down, then tells
 * their app. Nothing happens for an id that is not one of this person's friends.
 */
export const removeFriend =
  ({ friends, apps, allowLocal }: Pick<FriendDeps, 'friends' | 'apps' | 'allowLocal'>) =>
  async (id: string): Promise<void> => {
    const link = (await friends.listLinks()).find((each) => each.id === id)
    if (!link) return
    await friends.removeLink(id)
    const address = safeFriendUrl(link.url, allowLocal)
    // If this never arrives, their app finds out the next time it asks for my card.
    if (address) await apps.post(address, { fc: 1, do: 'bye' }, link.theirKey).catch(() => {})
  }
