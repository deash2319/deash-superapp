import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { SettlementRepository } from './money-settlement.repository'

/** Takes back a recorded payment; what is owed goes back to what it was. */
export const deleteSettlement =
  ({ settlements }: { settlements: SettlementRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    if (!(await settlements.list()).some((settlement) => settlement.id === id))
      return { ok: false, error: 'not-found' }
    await settlements.softDelete(id)
    return { ok: true, value: null }
  }
