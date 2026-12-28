import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { PotRepository } from './money-pot.repository'

/** Takes back money recorded as put into a pot, or taken out of it. */
export const deletePotContribution =
  ({ pots }: { pots: PotRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    if (!(await pots.listContributions()).some((contribution) => contribution.id === id))
      return { ok: false, error: 'not-found' }
    await pots.softDeleteContribution(id)
    return { ok: true, value: null }
  }
