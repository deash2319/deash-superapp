import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { ScanRepository } from './money-scan.repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'

/**
 * Removes a shared bill; the balance between you changes with it. When it is your part of a
 * receipt with friends, all of that receipt goes, with what the friends owe.
 */
export const deleteSharedExpense =
  ({ expenses, scans }: { expenses: SharedExpenseRepository; scans: ScanRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    const expense = await expenses.findById(id)
    if (!expense) return { ok: false, error: 'not-found' }
    await (expense.scanId ? scans.softDelete(expense.scanId) : expenses.softDelete(id))
    return { ok: true, value: null }
  }
