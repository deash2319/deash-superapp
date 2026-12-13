import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { TransactionRepository } from './money-transaction.repository'

/** Removes one of your charges (soft delete, so a statement re-import won't bring it back). */
export const deleteTransaction =
  ({ transactions }: { transactions: TransactionRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    if (!(await transactions.findById(id))) return { ok: false, error: 'not-found' }
    await transactions.softDelete(id)
    return { ok: true, value: null }
  }
