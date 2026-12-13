import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import type { FitnessDeps } from './fitness.ports'

export const deleteRepMax =
  ({ repMaxes, personId }: FitnessDeps) =>
  async (id: string): Promise<Result<null, FitnessError>> => {
    const max = await repMaxes.findById(id)
    if (max?.personId !== personId) return { ok: false, error: 'not-found' }
    await repMaxes.remove(id)
    return { ok: true, value: null }
  }
