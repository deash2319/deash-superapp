import type { Result } from '@/lib/result'
import { isEmoji } from '../domain/money-emoji.entity'
import type { FriendGroup } from '../domain/money-friend.entity'
import { cleanText } from '../domain/money-text.entity'
import { friendsFromTyped, type TypedFriend } from '../domain/money-typed-friend.entity'
import { MAX_FRIENDS_ON_BILL, MAX_NAME_LENGTH, type MoneyError } from '../domain/money.constants'
import type { FriendRepository } from './money-friend.repository'
import type { Clock } from './money.ports'

export type FriendGroupDraft = {
  id: string
  /** False when editing: the group has to be there still. */
  isNew: boolean
  name: string
  /** One emoji. */
  icon: string
  friendIds: readonly string[]
  /** Friends typed in this form, saved first. Their ids are in `friendIds` too. */
  newFriends: readonly TypedFriend[]
}

/** Adds or edits a group of friends. Bills that were made with it don't change. */
export const saveFriendGroup =
  ({ friends, now }: { friends: FriendRepository; now: Clock }) =>
  async (draft: FriendGroupDraft): Promise<Result<FriendGroup, MoneyError>> => {
    const invalid = { ok: false, error: 'invalid-input' } as const
    const name = cleanText(draft.name, MAX_NAME_LENGTH)
    const [known, groups] = await Promise.all([friends.listFriends(), friends.listGroups()])
    const added = friendsFromTyped(draft.newFriends, known, now())
    if (name === null || !isEmoji(draft.icon) || !added) return invalid
    const existing = groups.find(({ id }) => id === draft.id)
    // The form does not show removed friends; they are still in it if they come back.
    const removed = known.filter(
      ({ id, isRemoved }) => isRemoved && existing?.friendIds.includes(id),
    )
    const friendIds = [...new Set([...draft.friendIds, ...removed.map(({ id }) => id)])]
    const isEveryoneKnown = friendIds.every((id) =>
      [...known, ...added].some((friend) => friend.id === id),
    )
    if (!isEveryoneKnown || friendIds.length > MAX_FRIENDS_ON_BILL) return invalid
    if (!draft.isNew && !existing) return { ok: false, error: 'not-found' }

    const group: FriendGroup = {
      id: draft.id,
      name,
      icon: draft.icon,
      friendIds,
      createdAt: existing?.createdAt ?? now(),
    }
    for (const friend of added) await friends.saveFriend(friend)
    await friends.saveGroup(group)
    return { ok: true, value: group }
  }
