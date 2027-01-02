import type { Result } from '@/lib/result'
import { splitWithFriends, type FriendSplit } from '../domain/money-friend-split.entity'
import { isSameFriendBill, type FriendBill } from '../domain/money-friend.entity'
import { isDayKey } from '../domain/money-month.entity'
import { cleanNote, cleanText } from '../domain/money-text.entity'
import { friendsFromTyped, type TypedFriend } from '../domain/money-typed-friend.entity'
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_FRIENDS_ON_BILL,
  NOTE_MAX_LENGTH,
  type MoneyError,
} from '../domain/money.constants'
import type { FriendBillRepository, FriendRepository } from './money-friend.repository'
import type { Clock, MoneyPeople, NewId } from './money.ports'

/**
 * A bill with friends as typed. The form makes the ids, of the bill and of friends typed on it,
 * when it opens, so a save sent again lands on the same rows instead of adding the bill twice.
 */
export type FriendBillDraft = FriendSplit & {
  id: string
  /** False when editing: the bill has to be there still. */
  isNew: boolean
  spentOn: string
  description: string
  note: string | null
  /** Friends typed on this bill, saved first. Their ids are in `present` too. */
  newFriends: readonly TypedFriend[]
  /** The bill as the form was opened on, for an edit. What the other of you changed since is kept. */
  seen: FriendBill | null
}

type SaveFriendBillDeps = {
  people: MoneyPeople
  friends: FriendRepository
  friendBills: FriendBillRepository
  newId: NewId
  now: Clock
}

/**
 * Adds or edits a bill with friends. What everyone owes is worked out here from who was in and
 * who paid. An edit keeps what is settled settled; the difference then shows with that friend.
 */
export const saveFriendBill =
  ({ people, friends, friendBills, newId, now }: SaveFriendBillDeps) =>
  async (draft: FriendBillDraft): Promise<Result<FriendBill, MoneyError>> => {
    const invalid = { ok: false, error: 'invalid-input' } as const
    const description = cleanText(draft.description, MAX_DESCRIPTION_LENGTH)
    const note = cleanNote(draft.note, NOTE_MAX_LENGTH)
    const { present, payer, amountCents, exact } = draft
    if (
      description === null ||
      note === undefined ||
      !isDayKey(draft.spentOn) ||
      !Number.isSafeInteger(amountCents) ||
      amountCents <= 0 ||
      !Object.values(exact ?? {}).every(Number.isSafeInteger) ||
      present.length > MAX_FRIENDS_ON_BILL ||
      new Set(present).size !== present.length
    ) {
      return invalid
    }

    const [known, existing] = await Promise.all([
      friends.listFriends(),
      friendBills.findById(draft.id),
    ])
    if (!draft.isNew && !existing) return { ok: false, error: 'not-found' }
    // The friends' part of a receipt changes with the receipt, or the two would disagree.
    if (existing?.scanId) return invalid
    const added = friendsFromTyped(draft.newFriends, known, now())
    if (!added) return invalid
    const members = [people.me.id, ...(people.partner ? [people.partner.id] : [])]
    const friendIds = [...known, ...added].map(({ id }) => id)
    const everyone = [...members, ...friendIds]
    const isPayerKnown = (payer.kind === 'member' ? members : friendIds).includes(payer.id)
    if (!isPayerKnown || !present.every((id) => everyone.includes(id))) return invalid
    const split = splitWithFriends({ amountCents, present, payer, exact }, members)
    if (!split.ok) return invalid

    const before = (friendId: string, memberId: string) =>
      existing?.shares.find((share) => share.friendId === friendId && share.memberId === memberId)
    const bill: FriendBill = {
      id: draft.id,
      payer,
      spentOn: draft.spentOn,
      description,
      note,
      amountCents,
      present,
      shares: split.debts.map((debt, position) => {
        const share = before(debt.friendId, debt.memberId)
        return { ...debt, id: share?.id ?? newId(), settledBy: share?.settledBy ?? null, position }
      }),
      scanId: null,
      createdBy: existing?.createdBy ?? people.me.id,
      createdAt: existing?.createdAt ?? now(),
    }
    // Saving the same again, after an answer got lost, is fine.
    const isTheirs = (before: FriendBill, seen: FriendBill) =>
      !isSameFriendBill(before, seen) && !isSameFriendBill(before, bill)
    if (existing && draft.seen && isTheirs(existing, draft.seen)) {
      return { ok: false, error: 'changed-meanwhile' }
    }
    for (const friend of added) await friends.saveFriend(friend)
    const outcome = await friendBills.save(bill)
    return outcome === 'saved' ? { ok: true, value: bill } : { ok: false, error: outcome }
  }
