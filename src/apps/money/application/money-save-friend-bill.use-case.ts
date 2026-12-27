import type { Result } from '@/lib/result'
import type { FriendBill, FriendShare } from '../domain/money-friend.entity'
import { isDayKey } from '../domain/money-month.entity'
import { cleanNote, cleanText } from '../domain/money-text.entity'
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_FRIENDS_ON_BILL,
  MAX_NAME_LENGTH,
  NOTE_MAX_LENGTH,
  type MoneyError,
} from '../domain/money.constants'
import type { FriendBillRepository } from './money-friend-bill.repository'
import type { Clock, MoneyPeople } from './money.ports'

/**
 * Money to collect, typed in one go. The form makes the ids, of the bill and of each person, when
 * it opens. A save sent again after the connection dropped then lands on the same rows instead of
 * adding the bill twice.
 */
export type FriendBillDraft = {
  id: string
  /** False when editing: the bill has to be there still. */
  isNew: boolean
  owedTo: string
  spentOn: string
  description: string
  note: string | null
  people: readonly {
    id: string
    name: string
    owesCents: number
    /** Only for a person being added: someone already on the bill keeps what they have paid. */
    paidCents: number
  }[]
}

type SaveFriendBillDeps = { people: MoneyPeople; friends: FriendBillRepository; now: Clock }

const isCents = (value: number, min: number) => Number.isSafeInteger(value) && value >= min

/** Adds or edits something friends owe one of you for. */
export const saveFriendBill =
  ({ people, friends, now }: SaveFriendBillDeps) =>
  async (draft: FriendBillDraft): Promise<Result<FriendBill, MoneyError>> => {
    const description = cleanText(draft.description, MAX_DESCRIPTION_LENGTH)
    const note = cleanNote(draft.note, NOTE_MAX_LENGTH)
    const members = [people.me.id, people.partner?.id].filter(Boolean)
    const names = draft.people.map(({ name }) => cleanText(name, MAX_NAME_LENGTH))
    const isValid =
      description !== null &&
      note !== undefined &&
      isDayKey(draft.spentOn) &&
      members.includes(draft.owedTo) &&
      draft.people.length > 0 &&
      draft.people.length <= MAX_FRIENDS_ON_BILL &&
      new Set(draft.people.map(({ id }) => id)).size === draft.people.length &&
      names.every((name) => name !== null) &&
      draft.people.every((share) => isCents(share.owesCents, 1) && isCents(share.paidCents, 0))
    if (!isValid) return { ok: false, error: 'invalid-input' }

    const existing = await friends.findById(draft.id)
    if (!draft.isNew && !existing) return { ok: false, error: 'not-found' }

    // What someone has paid may have changed while the form was open, so an edit never sends it.
    const paidBefore = new Map(
      draft.isNew ? [] : existing?.people.map(({ id, paidCents }) => [id, paidCents]),
    )
    const bill: FriendBill = {
      id: draft.id,
      createdBy: existing?.createdBy ?? people.me.id,
      createdAt: existing?.createdAt ?? now(),
      owedTo: draft.owedTo,
      spentOn: draft.spentOn,
      description,
      note,
      people: draft.people.map((share, position): FriendShare => ({
        id: share.id,
        name: names[position] ?? '',
        owesCents: share.owesCents,
        paidCents: paidBefore.get(share.id) ?? share.paidCents,
        position,
      })),
    }
    await friends.save(bill)
    return { ok: true, value: bill }
  }
