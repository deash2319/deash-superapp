import { z } from 'zod'
import { overseasAmountSchema } from './money-currency.entity'
import {
  expenseFromDraft,
  itemisedSplit,
  type SharedExpenseDraft,
} from './money-shared-expense-draft.entity'
import { filedByPerson, isByItem, type SharedExpense } from './money-shared-expense.entity'
import { cleanNote, cleanText } from './money-text.entity'
import { KEEP_ITEMS, MAX_DESCRIPTION_LENGTH, NOTE_MAX_LENGTH } from './money.constants'

/**
 * What a person can change about a shared bill, as it once was. A bill can wait on a phone for
 * days, so it is sent with the versions that phone knew of; the server tells from them what was
 * changed here and what the other person changed since.
 */
export const billVersionSchema = z.object({
  spentOn: z.string().max(1_000),
  description: z.string().max(1_000),
  note: z.string().max(1_000).nullable(),
  categoryId: z.string().max(100).nullable(),
  paidBy: z.string().max(100),
  amountCents: z.number(),
  overseas: overseasAmountSchema.nullable().default(null),
  otherOwesCents: z.number(),
  isItemised: z.boolean(),
})
export type BillVersion = z.output<typeof billVersionSchema>

export const versionOf = (expense: SharedExpense): BillVersion => ({
  spentOn: expense.spentOn,
  description: expense.description,
  note: expense.note,
  categoryId: expense.categoryId,
  paidBy: expense.paidBy,
  amountCents: expense.amountCents,
  overseas: expense.overseas,
  otherOwesCents: expense.otherOwesCents,
  isItemised: isByItem(expense),
})

/** The version a draft leaves once it is saved. `before` has the amounts of an itemised bill. */
export const versionOfDraft = (
  draft: SharedExpenseDraft,
  before: BillVersion | null,
): BillVersion => {
  const typed = {
    spentOn: draft.spentOn,
    description: cleanText(draft.description, MAX_DESCRIPTION_LENGTH) ?? draft.description,
    note: cleanNote(draft.note, NOTE_MAX_LENGTH) ?? null,
    categoryId: draft.categoryId,
    paidBy: draft.paidBy,
  }
  // Only the day it was added needs the date and the person, and a version has neither.
  const expense = expenseFromDraft(draft, { meId: '', now: new Date(0), existing: null })
  if (expense) return { ...versionOf(expense), ...typed }
  const { amountCents, otherOwesCents } = before ?? { amountCents: 0, otherOwesCents: 0 }
  return { ...typed, amountCents, overseas: null, otherOwesCents, isItemised: true }
}

/**
 * One thing about a bill, from what was typed here, what the database has, and what this phone
 * knew it to be: first as it was opened, then as this phone may have saved it. Null when both of
 * you changed it.
 */
const settle = <T>(
  typed: T,
  stored: T,
  seen: readonly T[],
  isSame: (a: T, b: T) => boolean = Object.is,
): { value: T } | null => {
  if (isSame(typed, stored)) return { value: typed }
  // Nobody else touched it.
  if (seen.some((each) => isSame(each, stored))) return { value: typed }
  // It was not changed here, so the other person's change stands.
  if (seen.length > 0 && seen.every((each) => isSame(each, typed))) return { value: stored }
  return null
}

/** Who owes what goes together: an amount from one person never meets a split from the other. */
const isSameMoney = (a: BillVersion, b: BillVersion) =>
  a.paidBy === b.paidBy &&
  a.amountCents === b.amountCents &&
  a.otherOwesCents === b.otherOwesCents &&
  a.isItemised === b.isItemised &&
  a.overseas?.currency === b.overseas?.currency &&
  a.overseas?.amount === b.overseas?.amount &&
  a.overseas?.isEstimate === b.overseas?.isEstimate

type MergeContext = {
  existing: SharedExpense
  /** Oldest first. Empty for a draft that says nothing about it. */
  seen: readonly BillVersion[]
  meId: string
  now: Date
}

/** The bill's payer, amounts and items after the draft; null when both changed them. */
const mergeMoney = (
  draft: SharedExpenseDraft,
  { existing, seen, meId, now }: MergeContext,
): SharedExpense | null => {
  if (existing.scanId) return draft.splitMode === KEEP_ITEMS ? existing : null
  if (draft.splitMode === KEEP_ITEMS) {
    const payers = seen.map(({ paidBy }) => paidBy)
    if (existing.items.length === 0) {
      return payers.length > 0 && payers.every((paidBy) => paidBy === draft.paidBy)
        ? existing
        : null
    }
    const payer = settle(draft.paidBy, existing.paidBy, payers)
    if (!payer) return null
    return { ...existing, ...itemisedSplit(existing, payer.value), paidBy: payer.value }
  }
  const typed = expenseFromDraft(draft, { meId, now, existing })
  if (!typed) return null
  const [mine, theirs] = [versionOf(typed), versionOf(existing)]
  const money = settle(mine, theirs, seen, isSameMoney)
  if (!money) return null
  return money.value === mine ? typed : existing
}

/**
 * The bill after a draft, when the other person may have changed it too. Changes to different
 * things are all kept; when both changed the same thing it answers null, and the person decides.
 */
export const mergeBill = (
  draft: SharedExpenseDraft,
  context: MergeContext,
): SharedExpense | null => {
  const { existing } = context
  // A new bill that is there already is one this phone sent before.
  const known =
    context.seen.length === 0 && draft.isNew ? [versionOfDraft(draft, null)] : context.seen
  // An edit that says nothing about what it was opened on just applies.
  const seen = known.length === 0 ? [versionOf(existing)] : known
  const money = mergeMoney(draft, { ...context, seen })
  if (!money) return null

  const [typed, stored] = [versionOfDraft(draft, null), versionOf(existing)]
  const keep = <K extends 'spentOn' | 'description' | 'note' | 'categoryId'>(key: K) =>
    settle(
      typed[key],
      stored[key],
      seen.map((version) => version[key]),
    )
  // A receipt with friends has its own name and day, for both its parts.
  const [spentOn, description] = existing.scanId
    ? [{ value: existing.spentOn }, { value: existing.description }]
    : [keep('spentOn'), keep('description')]
  const note = keep('note')
  // What a person picks goes over what the sorting filled in meanwhile; the two are no conflict.
  const isPickedOverSorting =
    existing.sortedBy === 'auto' && seen[0]?.categoryId !== typed.categoryId
  const categoryId = isPickedOverSorting ? { value: typed.categoryId } : keep('categoryId')
  if (!spentOn || !description || !note || !categoryId) return null
  return {
    ...money,
    spentOn: spentOn.value,
    description: description.value,
    note: note.value,
    ...filedByPerson(categoryId.value, existing),
  }
}
