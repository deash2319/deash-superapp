import type { Result } from '@/lib/result'
import { isDayKey } from '../domain/money-month.entity'
import { splitReceipt, type ReceiptLine } from '../domain/money-receipt.entity'
import type { SharedExpense } from '../domain/money-shared-expense.entity'
import { cleanText } from '../domain/money-text.entity'
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_ITEM_NAME_LENGTH,
  MAX_PERCENT,
  SPLIT_FOR,
  type MoneyError,
} from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'
import type { Clock, MoneyPeople, NewId } from './money.ports'

export type ReceiptSplitDraft = {
  spentOn: string
  description: string
  categoryId: string | null
  paidBy: string
  lines: readonly ReceiptLine[]
  servicePercent: number
  gstPercent: number
}

type SaveReceiptSplitDeps = {
  people: MoneyPeople
  expenses: SharedExpenseRepository
  categories: CategoryRepository
  newId: NewId
  now: Clock
}

const isPercent = (value: number) => Number.isFinite(value) && value >= 0 && value <= MAX_PERCENT

/** Adds an itemised bill to Us, with what the other person owes worked out item by item. */
export const saveReceiptSplit =
  ({ people, expenses, categories, newId, now }: SaveReceiptSplitDeps) =>
  async (draft: ReceiptSplitDraft): Promise<Result<SharedExpense, MoneyError>> => {
    const description = cleanText(draft.description, MAX_DESCRIPTION_LENGTH)
    const lines = draft.lines.map((line) => ({
      ...line,
      name: cleanText(line.name, MAX_ITEM_NAME_LENGTH),
    }))
    const members = [people.me.id, people.partner?.id].filter(Boolean)
    const isValid =
      description !== null &&
      isDayKey(draft.spentOn) &&
      members.includes(draft.paidBy) &&
      isPercent(draft.servicePercent) &&
      isPercent(draft.gstPercent) &&
      lines.length > 0 &&
      lines.every(
        (line) =>
          line.name !== null &&
          Number.isInteger(line.amountCents) &&
          line.amountCents !== 0 &&
          SPLIT_FOR.includes(line.forWhom),
      )
    if (!isValid) return { ok: false, error: 'invalid-input' }

    const split = splitReceipt(draft.lines, draft)
    if (split.totalCents <= 0) return { ok: false, error: 'invalid-input' }
    if (draft.categoryId !== null) {
      const visible = await categories.listVisible()
      if (!visible.some(({ id, ownerId }) => id === draft.categoryId && ownerId === null)) {
        return { ok: false, error: 'invalid-input' }
      }
    }

    const expense: SharedExpense = {
      id: newId(),
      spentOn: draft.spentOn,
      description,
      amountCents: split.totalCents,
      categoryId: draft.categoryId,
      paidBy: draft.paidBy,
      otherOwesCents: split.otherOwesCents,
      otherOwesPercent: null,
      servicePercent: draft.servicePercent,
      gstPercent: draft.gstPercent,
      items: lines.map((line, position) => ({
        id: newId(),
        name: line.name ?? '',
        amountCents: line.amountCents,
        forWhom: line.forWhom,
        position,
      })),
      note: null,
      createdBy: people.me.id,
      createdAt: now(),
    }
    await expenses.save(expense)
    return { ok: true, value: expense }
  }
