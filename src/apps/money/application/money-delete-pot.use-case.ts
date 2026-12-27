import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { PotRepository } from './money-pot.repository'

/** Removes a savings pot. What was put in goes out of sight with it. */
export const deletePot =
  ({ pots }: { pots: PotRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    if (!(await pots.findPot(id))) return { ok: false, error: 'not-found' }
    await pots.softDeletePot(id)
    return { ok: true, value: null }
  }
