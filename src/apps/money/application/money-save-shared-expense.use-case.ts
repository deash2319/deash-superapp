import type { Result } from '@/lib/result'
import { isDayKey } from '../domain/money-month.entity'
import { otherOwesFor, type SharedExpense } from '../domain/money-shared-expense.entity'
import { cleanNote, cleanText } from '../domain/money-text.entity'
import {
  MAX_DESCRIPTION_LENGTH,
  NOTE_MAX_LENGTH,
  SPLIT_MODES,
  type MoneyError,
  type SplitMode,
} from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'
import type { Clock, MoneyPeople, NewId } from './money.ports'

/** A shared bill without items: `id` null adds one, an id edits that one. */
export type SharedExpenseDraft = {
  id: string | null
  spentOn: string
  description: string
  amountCents: number
  categoryId: string | null
  paidBy: string
  splitMode: SplitMode
  /** What the other person owes, when `splitMode` is `custom`. */
  customCents: number
  note: string | null
}

type SaveSharedExpenseDeps = {
  people: MoneyPeople
  expenses: SharedExpenseRepository
  categories: CategoryRepository
  newId: NewId
  now: Clock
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
      SPLIT_MODES.includes(draft.splitMode) &&
      members.includes(draft.paidBy)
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

    const expense: SharedExpense = {
      ...(existing ?? { id: newId(), createdBy: people.me.id, createdAt: now() }),
      spentOn: draft.spentOn,
      description,
      amountCents: draft.amountCents,
      categoryId: draft.categoryId,
      paidBy: draft.paidBy,
      otherOwesCents: otherOwesFor(draft.amountCents, draft.splitMode, draft.customCents),
      // A plain split replaces any itemised one.
      servicePercent: null,
      gstPercent: null,
      items: [],
      note,
    }
    await expenses.save(expense)
    return { ok: true, value: expense }
  }
