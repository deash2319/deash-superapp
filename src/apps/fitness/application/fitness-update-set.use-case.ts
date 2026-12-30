import type { Result } from '@/lib/result'
import type { FitnessError, SetEffort } from '../domain/fitness.constants'
import { liftSetInputSchema, type LiftSet } from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

const changeSchema = liftSetInputSchema.pick({
  weightKg: true,
  reps: true,
  durationSeconds: true,
  effort: true,
})

/** A set's new weight and reps, or its new hold for a timed exercise. */
export type SetChangeInput = {
  id: string
  weightKg: number
  reps: number
  durationSeconds?: number | null
  effort?: SetEffort | null
}

/** Corrects the weight, reps or hold of a set already logged, in any of the person's workouts. */
export const updateSet =
  ({ liftSets, workouts, personId }: FitnessDeps) =>
  async ({ id, ...change }: SetChangeInput): Promise<Result<LiftSet, FitnessError>> => {
    const parsed = changeSchema.safeParse(change)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const set = await liftSets.findById(id)
    const workout = set ? await workouts.findById(set.workoutId) : null
    if (!set || workout?.personId !== personId) return { ok: false, error: 'not-found' }
    const updated = { ...set, ...parsed.data }
    await liftSets.save(updated)
    return { ok: true, value: updated }
  }
