import type { Result } from '@/lib/result'
import { mergeBill, type BillVersion } from '../domain/money-bill-version.entity'
import { sgdCentsAt } from '../domain/money-currency.entity'
import { isDayKey } from '../domain/money-month.entity'
import {
  expenseFromDraft,
  type SharedExpenseDraft,
} from '../domain/money-shared-expense-draft.entity'
import type { SharedExpense } from '../domain/money-shared-expense.entity'
import { ruleWords } from '../domain/money-shared-rule.entity'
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
import type { SharedRuleRepository } from './money-shared-rule.repository'
import type { Clock, MoneyPeople } from './money.ports'

type SaveSharedExpenseDeps = {
  people: MoneyPeople
  expenses: SharedExpenseRepository
  categories: CategoryRepository
  sharedRules: SharedRuleRepository
  now: Clock
}

/** An estimate has to be what its rate makes of it, so no other amount is ever called one. */
const isEstimateRight = ({ overseas, amountCents }: SharedExpenseDraft) =>
  !overseas?.isEstimate ||
  (overseas.rate !== null && sgdCentsAt(overseas, overseas.rate) === amountCents)

/**
 * Where bills filed in these categories are now. A bill can come from a form or a queue that is
 * behind: the bills of a small category deleted since are in its big one, and those of any other
 * have none. One that is not a shared category, and never was, is left out.
 */
const filedNow = async (
  categories: CategoryRepository,
  bills: readonly { categoryId: string | null }[],
) => {
  const visible = await categories.listVisible()
  const isLive = (id: string | null) =>
    visible.some((category) => category.id === id && category.ownerId === null)
  const now = new Map<string | null, string | null>([[null, null]])
  for (const id of new Set(bills.map(({ categoryId }) => categoryId))) {
    if (id === null) continue
    if (isLive(id)) {
      now.set(id, id)
      continue
    }
    const deleted = await categories.findDeleted(id)
    if (deleted) now.set(id, isLive(deleted.parentId) ? deleted.parentId : null)
  }
  return now
}

/**
 * Adds or edits something one of you paid for both of you. A category that replaces one the sorting
 * chose is remembered for the next bill like it.
 *
 * @param sentBy Who typed it. A bill can wait on a phone, and the other person may have signed in
 * there since; it then waits for the one who typed it instead of being saved as the other's.
 * @param seen The versions of the bill that phone knew of, oldest first. What the other person
 * changed since is kept, and a bill you both changed the same thing of is `changed-meanwhile`.
 */
export const saveSharedExpense =
  ({ people, expenses, categories, sharedRules, now }: SaveSharedExpenseDeps) =>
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
      isEstimateRight(draft) &&
      (draft.splitMode === KEEP_ITEMS || SPLIT_MODES.includes(draft.splitMode)) &&
      members.includes(draft.paidBy) &&
      (draft.splitMode !== 'percent' ||
        (draft.percentSplit !== null &&
          members.includes(draft.percentSplit.personId) &&
          isSplitPercent(draft.percentSplit.percent)))
    if (!isValid) return { ok: false, error: 'invalid-input' }

    const nowFiled = await filedNow(categories, [draft, ...seen])
    if (!nowFiled.has(draft.categoryId)) return { ok: false, error: 'invalid-input' }
    const filed = <T extends { categoryId: string | null }>(bill: T): T => ({
      ...bill,
      categoryId: nowFiled.get(bill.categoryId) ?? null,
    })

    const existing = await expenses.findById(draft.id)
    if (!draft.isNew && !existing) return { ok: false, error: 'not-found' }

    const clean = filed({ ...draft, description, note })
    const at = { meId: people.me.id, now: now() }
    // A draft that keeps its items needs some to keep.
    const keepsNothing = draft.splitMode === KEEP_ITEMS && !existing
    if (keepsNothing) return { ok: false, error: 'invalid-input' }
    const expense = existing
      ? mergeBill(clean, { ...at, existing, seen: seen.map(filed) })
      : expenseFromDraft(clean, { ...at, existing })
    if (!expense) return { ok: false, error: 'changed-meanwhile' }
    const keepsCategory = expense.categoryId === existing?.categoryId
    if (existing?.sortedBy === 'auto' && !keepsCategory && expense.categoryId !== null) {
      // First, so that a bill sent again after its save failed still teaches it.
      const match = ruleWords(expense.description)
      if (match) await sharedRules.save({ match, categoryId: expense.categoryId })
    }
    await expenses.save(expense, { keepsCategory })
    return { ok: true, value: expense }
  }
