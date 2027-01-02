import type { Result } from '@/lib/result'
import { isDayKey } from '../domain/money-month.entity'
import {
  isOnlyTheTwoOfYou,
  isSameScan,
  itemsForTwo,
  scanParts,
  scanShares,
  type Scan,
  type ScanBill,
  type ScanItem,
} from '../domain/money-scan.entity'
import { filedByPerson, type SharedExpense } from '../domain/money-shared-expense.entity'
import { cleanText } from '../domain/money-text.entity'
import { friendsFromTyped, type TypedFriend } from '../domain/money-typed-friend.entity'
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_FRIENDS_ON_BILL,
  MAX_ITEM_NAME_LENGTH,
  MAX_PERCENT,
  MAX_SCAN_ITEMS,
  type MoneyError,
} from '../domain/money.constants'
import type { FriendBillRepository, FriendRepository } from './money-friend.repository'
import type { ScanBills, ScanRepository } from './money-scan.repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'
import type { Clock, MoneyPeople, NewId } from './money.ports'

/**
 * A receipt as checked and tagged. The screen makes the ids, of the receipt, its items and friends
 * typed on it, so a save sent again lands on the same rows instead of adding it twice.
 */
export type ScanDraft = Omit<ScanBill, 'items'> & {
  id: string
  /** False when editing: the receipt has to be there still. */
  isNew: boolean
  spentOn: string
  description: string
  /** In the order on the receipt. */
  items: readonly Omit<ScanItem, 'position'>[]
  /** Friends typed on this receipt, saved first. Their ids are in `present` too. */
  newFriends: readonly TypedFriend[]
  /** The receipt as the screen was opened on, for an edit. What changed since is kept. */
  seen: Scan | null
}

type SaveScanDeps = {
  people: MoneyPeople
  friends: FriendRepository
  friendBills: FriendBillRepository
  expenses: SharedExpenseRepository
  scans: ScanRepository
  newId: NewId
  now: Clock
}

const isPercent = (value: number) => Number.isFinite(value) && value >= 0 && value <= MAX_PERCENT

/** The draft with its names tidied, or null when something in it can't be right. */
const checked = (draft: ScanDraft) => {
  const { present, items, servicePercent, gstPercent } = draft
  const description = cleanText(draft.description, MAX_DESCRIPTION_LENGTH)
  const named = items.map((item, position) => ({
    ...item,
    position,
    name: cleanText(item.name, MAX_ITEM_NAME_LENGTH) ?? '',
  }))
  const isValid =
    isDayKey(draft.spentOn) &&
    isPercent(servicePercent) &&
    isPercent(gstPercent) &&
    present.length <= MAX_FRIENDS_ON_BILL &&
    new Set(present).size === present.length &&
    named.length > 0 &&
    named.length <= MAX_SCAN_ITEMS &&
    named.every(
      ({ name, amountCents, had }) =>
        name !== '' &&
        Number.isSafeInteger(amountCents) &&
        amountCents !== 0 &&
        had.length > 0 &&
        new Set(had).size === had.length &&
        had.every((id) => present.includes(id)),
    )
  return isValid && description !== null ? { ...draft, description, items: named } : null
}

/**
 * Saves a receipt and puts each part where it belongs: the two of you's shares go to Us as one
 * bill, and what friends and you owe each other goes to Friends. Both are worked out here from who
 * had what. A new one with nobody but the two of you is an ordinary bill in Us with its items.
 * An edit keeps what is settled settled; the difference then shows as an adjustment.
 */
export const saveScan =
  ({ people, friends, friendBills, expenses, scans, newId, now }: SaveScanDeps) =>
  async (draft: ScanDraft): Promise<Result<ScanBills, MoneyError>> => {
    const invalid = { ok: false, error: 'invalid-input' } as const
    const clean = checked(draft)
    if (!clean) return invalid

    const [known, before, oldExpense, oldBill] = await Promise.all([
      friends.listFriends(),
      scans.findById(draft.id),
      expenses.findByScan(draft.id),
      friendBills.findByScan(draft.id),
    ])
    if (!draft.isNew && !before) return { ok: false, error: 'not-found' }
    const added = friendsFromTyped(draft.newFriends, known, now())
    if (!added) return invalid
    const members = [people.me.id, ...(people.partner ? [people.partner.id] : [])]
    const friendIds = [...known, ...added].map(({ id }) => id)
    const { payer, present, description, spentOn, servicePercent, gstPercent, items } = clean
    const isPayerKnown = (payer.kind === 'member' ? members : friendIds).includes(payer.id)
    if (!isPayerKnown || !present.every((id) => [...members, ...friendIds].includes(id))) {
      return invalid
    }

    const scan: Scan = {
      id: draft.id,
      spentOn,
      description,
      payer,
      servicePercent,
      gstPercent,
      present,
      items,
      createdBy: before?.createdBy ?? people.me.id,
      createdAt: before?.createdAt ?? now(),
    }
    // Saving the same again, after an answer got lost, is fine.
    if (before && draft.seen && !isSameScan(before, draft.seen) && !isSameScan(before, scan)) {
      return { ok: false, error: 'changed-meanwhile' }
    }
    const { totalCents, shares } = scanShares(scan)
    if (totalCents <= 0) return invalid
    const { us, debts } = scanParts(scan, members)

    const onUs = (part: NonNullable<typeof us>): SharedExpense => ({
      id: oldExpense?.id ?? (draft.isNew ? draft.id : newId()),
      spentOn,
      description,
      ...part,
      ...filedByPerson(oldExpense?.categoryId ?? null, oldExpense),
      overseas: null,
      otherOwesPercent: null,
      servicePercent,
      gstPercent,
      items: [],
      settledBy: oldExpense?.settledBy ?? null,
      scanId: scan.id,
      note: oldExpense?.note ?? null,
      createdBy: oldExpense?.createdBy ?? people.me.id,
      createdAt: oldExpense?.createdAt ?? now(),
    })

    if (!before && isOnlyTheTwoOfYou(scan, members)) {
      const other = members.find((id) => id !== payer.id)
      // There already when the answer to an earlier try got lost; it may have been filed since.
      const sent = await expenses.findById(draft.id)
      const expense = {
        ...onUs({
          paidBy: payer.id,
          amountCents: totalCents,
          otherOwesCents: (other && shares.get(other)) || 0,
        }),
        ...(sent && filedByPerson(sent.categoryId, sent)),
        note: sent?.note ?? null,
        scanId: null,
        items: itemsForTwo(scan),
      }
      await expenses.save(expense, { keepsCategory: sent !== null })
      return { ok: true, value: { expense, bill: null } }
    }
    // A bill that says nobody owes anything would be nowhere to be seen.
    if (!us && debts.length === 0) return invalid

    const shareBefore = (friendId: string, memberId: string) =>
      oldBill?.shares.find((share) => share.friendId === friendId && share.memberId === memberId)
    const parts: ScanBills = {
      expense: us && onUs(us),
      bill:
        debts.length === 0
          ? null
          : {
              id: oldBill?.id ?? newId(),
              payer,
              spentOn,
              description,
              note: oldBill?.note ?? null,
              amountCents: totalCents,
              present,
              shares: debts.map((debt, position) => {
                const share = shareBefore(debt.friendId, debt.memberId)
                return {
                  ...debt,
                  id: share?.id ?? newId(),
                  settledBy: share?.settledBy ?? null,
                  position,
                }
              }),
              scanId: scan.id,
              createdBy: oldBill?.createdBy ?? people.me.id,
              createdAt: oldBill?.createdAt ?? now(),
            },
    }
    for (const friend of added) await friends.saveFriend(friend)
    const outcome = await scans.save(scan, parts)
    return outcome === 'saved' ? { ok: true, value: parts } : { ok: false, error: outcome }
  }
