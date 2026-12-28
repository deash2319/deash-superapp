import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { CardRepository } from './money-card.repository'

/** Undoes a tick, by either of you, so the check shows as not done again. */
export const untickCardCheck =
  ({ cards }: { cards: CardRepository }) =>
  async (checkId: string): Promise<Result<null, MoneyError>> => {
    if (!(await cards.findCheck(checkId))) return { ok: false, error: 'not-found' }
    await cards.softDeleteCheck(checkId)
    return { ok: true, value: null }
  }
