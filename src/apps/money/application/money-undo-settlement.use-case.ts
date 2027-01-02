import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { SettlementRepository } from './money-settlement.repository'

/** Takes back a payment recorded by mistake. What it settled is open and owed again. */
export const undoSettlement =
  ({ settlements }: { settlements: SettlementRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    const outcome = await settlements.undo(id)
    return outcome === 'saved' ? { ok: true, value: null } : { ok: false, error: outcome }
  }
