import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { SharedExpenseRepository } from './money-shared-expense.repository'

/** Removes a shared bill; the balance between you changes with it. */
export const deleteSharedExpense =
  ({ expenses }: { expenses: SharedExpenseRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    if (!(await expenses.findById(id))) return { ok: false, error: 'not-found' }
    await expenses.softDelete(id)
    return { ok: true, value: null }
  }
