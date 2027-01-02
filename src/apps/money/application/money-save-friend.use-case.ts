import type { Result } from '@/lib/result'
import { nextFriendColour, type Friend } from '../domain/money-friend.entity'
import { cleanNote, cleanText } from '../domain/money-text.entity'
import { MAX_NAME_LENGTH, MAX_PAYNOW_NAME_LENGTH, type MoneyError } from '../domain/money.constants'
import type { FriendRepository } from './money-friend.repository'
import type { Clock } from './money.ports'

export type FriendDraft = {
  id: string
  /** False when editing: the friend has to be there still. */
  isNew: boolean
  name: string
  paynowName: string | null
}

/**
 * Adds or renames a friend. Two may have the same name, as people do; the form asks first.
 */
export const saveFriend =
  ({ friends, now }: { friends: FriendRepository; now: Clock }) =>
  async (draft: FriendDraft): Promise<Result<Friend, MoneyError>> => {
    const name = cleanText(draft.name, MAX_NAME_LENGTH)
    const paynowName = cleanNote(draft.paynowName, MAX_PAYNOW_NAME_LENGTH)
    if (name === null || paynowName === undefined) return { ok: false, error: 'invalid-input' }
    const everyone = await friends.listFriends()
    const existing = everyone.find(({ id }) => id === draft.id)
    if (!draft.isNew && !existing) return { ok: false, error: 'not-found' }
    const friend: Friend = {
      id: draft.id,
      name,
      paynowName,
      colour: existing?.colour ?? nextFriendColour(everyone.filter(({ isRemoved }) => !isRemoved)),
      isRemoved: existing?.isRemoved ?? false,
      createdAt: existing?.createdAt ?? now(),
    }
    await friends.saveFriend(friend)
    return { ok: true, value: friend }
  }
