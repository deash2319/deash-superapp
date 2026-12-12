import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import {
  isOpenWorkout,
  liftSetInputSchema,
  type LiftSet,
  type LiftSetInput,
} from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

/** Logs a set just done in the person's open workout; it takes the next set number. */
export const logSet =
  ({ workouts, liftSets, exercises, personId, newId, now }: FitnessDeps) =>
  async (input: LiftSetInput & { workoutId: string }): Promise<Result<LiftSet, FitnessError>> => {
    const parsed = liftSetInputSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const workout = await workouts.findById(input.workoutId)
    if (!workout || workout.personId !== personId) return { ok: false, error: 'not-found' }
    if (!isOpenWorkout(workout)) return { ok: false, error: 'no-open-workout' }
    if (!(await exercises.findById(parsed.data.exerciseId))) {
      return { ok: false, error: 'not-found' }
    }

    const done = (await liftSets.list()).filter(
      (set) => set.workoutId === workout.id && set.exerciseId === parsed.data.exerciseId,
    )
    const set: LiftSet = {
      id: newId(),
      workoutId: workout.id,
      ...parsed.data,
      setNo: Math.max(0, ...done.map((s) => s.setNo)) + 1,
      doneAt: now(),
    }
    await liftSets.save(set)
    return { ok: true, value: set }
  }
