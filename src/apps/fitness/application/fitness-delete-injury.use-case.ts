import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import type { FitnessDeps } from './fitness.ports'

/** Removes an injury recorded by mistake. A healed one keeps its row with a healed date. */
export const deleteInjury =
  ({ injuries, personId }: FitnessDeps) =>
  async (id: string): Promise<Result<null, FitnessError>> => {
    const injury = await injuries.findById(id)
    if (injury?.personId !== personId) return { ok: false, error: 'not-found' }
    await injuries.remove(id)
    return { ok: true, value: null }
  }
