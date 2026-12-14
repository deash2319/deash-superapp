import type { Result } from '@/lib/result'
import type { WeddingError } from '../domain/wedding.constants'
import {
  expenseDraftSchema,
  type Expense,
  type ExpenseDraft,
} from '../domain/wedding-expense.entity'
import type { NewId } from './wedding.ports'
import type { WeddingRepositories } from './wedding-repositories.repository'

type ExpenseDeps = Pick<WeddingRepositories, 'expenses' | 'vendors'> & { newId: NewId }

export type ExpenseInput = { id: string | null; draft: ExpenseDraft }

/** Adds a payment or changes one, such as marking it paid. Its vendor must exist. */
export const saveExpense =
  ({ expenses, vendors, newId }: ExpenseDeps) =>
  async ({ id, draft }: ExpenseInput): Promise<Result<Expense, WeddingError>> => {
    const parsed = expenseDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const existing = id ? await expenses.findById(id) : null
    if (id && !existing) return { ok: false, error: 'not-found' }
    if (parsed.data.vendorId && !(await vendors.findById(parsed.data.vendorId))) {
      return { ok: false, error: 'not-found' }
    }
    const expense: Expense = { ...parsed.data, id: existing?.id ?? newId() }
    await expenses.save(expense)
    return { ok: true, value: expense }
  }

export const deleteExpense =
  ({ expenses }: Pick<ExpenseDeps, 'expenses'>) =>
  async (id: string): Promise<Result<void, WeddingError>> => {
    if (!(await expenses.findById(id))) return { ok: false, error: 'not-found' }
    await expenses.softDelete(id)
    return { ok: true, value: undefined }
  }
