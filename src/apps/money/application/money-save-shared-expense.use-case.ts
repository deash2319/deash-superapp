import type { Result } from '@/lib/result'
import { isDayKey } from '../domain/money-month.entity'
import { forWhomIfOtherPaid, splitReceipt } from '../domain/money-receipt.entity'
import { otherOwesFor, type SharedExpense } from '../domain/money-shared-expense.entity'
import { isSplitPercent, otherPercentOf, type PersonSplit } from '../domain/money-split.entity'
import { cleanNote, cleanText } from '../domain/money-text.entity'
import {
  KEEP_ITEMS,
  MAX_DESCRIPTION_LENGTH,
  NOTE_MAX_LENGTH,
  SPLIT_MODES,
  type MoneyError,
  type SplitMode,
} from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'
import type { Clock, MoneyPeople, NewId } from './money.ports'

/** A shared bill typed in one go: `id` null adds one, an id edits that one. */
export type SharedExpenseDraft = {
  id: string | null
  spentOn: string
  description: string
  amountCents: number
  categoryId: string | null
  paidBy: string
  /**
   * `items` edits an itemised bill and keeps its items, service, GST and total, so `amountCents`
   * and `customCents` are not read. Any other mode replaces the items with a plain split.
   */
  splitMode: SplitMode | typeof KEEP_ITEMS
  /** What the other person owes, when `splitMode` is `custom`. */
  customCents: number
  /** Who covers how much, when `splitMode` is `percent`. */
  percentSplit: PersonSplit | null
  note: string | null
}

type SaveSharedExpenseDeps = {
  people: MoneyPeople
  expenses: SharedExpenseRepository
  categories: CategoryRepository
  newId: NewId
  now: Clock
}

type Split = Pick<
  SharedExpense,
  'amountCents' | 'otherOwesCents' | 'otherOwesPercent' | 'servicePercent' | 'gstPercent' | 'items'
>

/** The bill's own items under its new payer. Each person still had what they had. */
const itemisedSplit = (existing: SharedExpense, paidBy: string): Split => {
  if (existing.paidBy === paidBy) return existing
  const items = existing.items.map((item) => ({
    ...item,
    forWhom: forWhomIfOtherPaid(item.forWhom),
  }))
  const split = splitReceipt(items, {
    servicePercent: existing.servicePercent ?? 0,
    gstPercent: existing.gstPercent ?? 0,
  })
  return { ...existing, otherOwesCents: split.otherOwesCents, items }
}

const plainSplit = (draft: SharedExpenseDraft, mode: SplitMode): Split => {
  const { amountCents, customCents, percentSplit, paidBy } = draft
  const otherPercent =
    mode === 'percent' && percentSplit ? otherPercentOf(percentSplit, paidBy) : null
  return {
    amountCents,
    otherOwesCents: otherOwesFor(amountCents, mode, {
      customCents,
      otherPercent: otherPercent ?? undefined,
    }),
    otherOwesPercent: otherPercent,
    servicePercent: null,
    gstPercent: null,
    items: [],
  }
}

/** Adds or edits something one of you paid for both of you. */
export const saveSharedExpense =
  ({ people, expenses, categories, newId, now }: SaveSharedExpenseDeps) =>
  async (draft: SharedExpenseDraft): Promise<Result<SharedExpense, MoneyError>> => {
    const description = cleanText(draft.description, MAX_DESCRIPTION_LENGTH)
    const note = cleanNote(draft.note, NOTE_MAX_LENGTH)
    const members = [people.me.id, people.partner?.id].filter(Boolean)
    const isValid =
      description !== null &&
      note !== undefined &&
      isDayKey(draft.spentOn) &&
      Number.isInteger(draft.amountCents) &&
      draft.amountCents > 0 &&
      (draft.splitMode === KEEP_ITEMS || SPLIT_MODES.includes(draft.splitMode)) &&
      members.includes(draft.paidBy) &&
      (draft.splitMode !== 'percent' ||
        (draft.percentSplit !== null &&
          members.includes(draft.percentSplit.personId) &&
          isSplitPercent(draft.percentSplit.percent)))
    if (!isValid) return { ok: false, error: 'invalid-input' }

    if (draft.categoryId !== null) {
      const visible = await categories.listVisible()
      const isShared = visible.some(
        (category) => category.id === draft.categoryId && category.ownerId === null,
      )
      if (!isShared) return { ok: false, error: 'invalid-input' }
    }

    const existing = draft.id ? await expenses.findById(draft.id) : null
    if (draft.id && !existing) return { ok: false, error: 'not-found' }

    let split: Split
    if (draft.splitMode === KEEP_ITEMS) {
      if (!existing || existing.items.length === 0) return { ok: false, error: 'invalid-input' }
      split = itemisedSplit(existing, draft.paidBy)
    } else {
      split = plainSplit(draft, draft.splitMode)
    }

    const expense: SharedExpense = {
      ...(existing ?? { id: newId(), createdBy: people.me.id, createdAt: now() }),
      spentOn: draft.spentOn,
      description,
      categoryId: draft.categoryId,
      paidBy: draft.paidBy,
      amountCents: split.amountCents,
      otherOwesCents: split.otherOwesCents,
      otherOwesPercent: split.otherOwesPercent,
      servicePercent: split.servicePercent,
      gstPercent: split.gstPercent,
      items: split.items,
      note,
    }
    await expenses.save(expense)
    return { ok: true, value: expense }
  }
