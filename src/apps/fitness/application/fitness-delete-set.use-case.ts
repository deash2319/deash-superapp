import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import type { FitnessDeps } from './fitness.ports'

/** Takes back a set logged by mistake. */
export const deleteSet =
  ({ liftSets, workouts, personId }: FitnessDeps) =>
  async (id: string): Promise<Result<null, FitnessError>> => {
    const set = await liftSets.findById(id)
    const workout = set ? await workouts.findById(set.workoutId) : null
    if (!set || workout?.personId !== personId) return { ok: false, error: 'not-found' }
    await liftSets.remove(id)
    return { ok: true, value: null }
  }
