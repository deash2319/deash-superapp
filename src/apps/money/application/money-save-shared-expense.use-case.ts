import type { Result } from '@/lib/result'
import { mergeBill, type BillVersion } from '../domain/money-bill-version.entity'
import { isDayKey } from '../domain/money-month.entity'
import {
  expenseFromDraft,
  type SharedExpenseDraft,
} from '../domain/money-shared-expense-draft.entity'
import type { SharedExpense } from '../domain/money-shared-expense.entity'
import { isSplitPercent } from '../domain/money-split.entity'
import { cleanNote, cleanText } from '../domain/money-text.entity'
import {
  KEEP_ITEMS,
  MAX_DESCRIPTION_LENGTH,
  NOTE_MAX_LENGTH,
  SPLIT_MODES,
  type MoneyError,
} from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'
import type { Clock, MoneyPeople } from './money.ports'

type SaveSharedExpenseDeps = {
  people: MoneyPeople
  expenses: SharedExpenseRepository
  categories: CategoryRepository
  now: Clock
}

/**
 * Adds or edits something one of you paid for both of you.
 *
 * @param sentBy Who typed it. A bill can wait on a phone, and the other person may have signed in
 * there since; it then waits for the one who typed it instead of being saved as the other's.
 * @param seen The versions of the bill that phone knew of, oldest first. What the other person
 * changed since is kept, and a bill you both changed the same thing of is `changed-meanwhile`.
 */
export const saveSharedExpense =
  ({ people, expenses, categories, now }: SaveSharedExpenseDeps) =>
  async (
    draft: SharedExpenseDraft,
    sentBy: string = people.me.id,
    seen: readonly BillVersion[] = [],
  ): Promise<Result<SharedExpense, MoneyError>> => {
    if (sentBy !== people.me.id) return { ok: false, error: 'signed-out' }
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

    const existing = await expenses.findById(draft.id)
    if (!draft.isNew && !existing) return { ok: false, error: 'not-found' }

    const clean = { ...draft, description, note }
    const at = { meId: people.me.id, now: now() }
    // A draft that keeps its items needs some to keep.
    const keepsNothing = draft.splitMode === KEEP_ITEMS && !existing
    if (keepsNothing) return { ok: false, error: 'invalid-input' }
    const expense = existing
      ? mergeBill(clean, { ...at, existing, seen })
      : expenseFromDraft(clean, { ...at, existing })
    if (!expense) return { ok: false, error: 'changed-meanwhile' }
    await expenses.save(expense)
    return { ok: true, value: expense }
  }
