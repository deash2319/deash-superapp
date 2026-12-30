import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { latestBodyWeight } from '../domain/fitness-body-weight.entity'
import { liftingCalories } from '../domain/fitness-calories.entity'
import { knownEfforts } from '../domain/fitness-effort.entity'
import {
  isOpenWorkout,
  setsOf,
  workoutMinutes,
  type Workout,
} from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

/**
 * Ends the workout now, or at `at` when it was left open and ended earlier, and works out calories
 * burnt from its length, how hard its sets were and the newest body weight.
 * With no body weight the figure is left empty for the person or the coach to fill in.
 */
export const finishWorkout =
  ({ workouts, liftSets, bodyWeights, personId, now }: FitnessDeps) =>
  async (workoutId: string, at?: Date): Promise<Result<Workout, FitnessError>> => {
    const workout = await workouts.findById(workoutId)
    if (!workout || workout.personId !== personId) return { ok: false, error: 'not-found' }
    if (!isOpenWorkout(workout)) return { ok: false, error: 'no-open-workout' }

    // A phone's clock can run a little ahead of the server's.
    const endedAt = at && at < now() ? at : now()
    if (endedAt < workout.startedAt) return { ok: false, error: 'invalid-input' }
    const ended = { ...workout, endedAt }
    const [allSets, mine] = await Promise.all([liftSets.list(), workouts.list()])
    const sets = setsOf(
      allSets,
      mine.filter((w) => w.personId === personId),
    )
    const efforts = knownEfforts(
      sets.filter((set) => set.workoutId === workoutId),
      sets,
    )
    const weight = latestBodyWeight(
      (await bodyWeights.list()).filter((w) => w.personId === personId),
    )
    const finished: Workout = {
      ...ended,
      calories:
        workout.calories ??
        (weight
          ? {
              kcal: liftingCalories(weight.weightKg, workoutMinutes(ended, endedAt), efforts),
              source: 'formula',
            }
          : null),
    }
    await workouts.save(finished)
    return { ok: true, value: finished }
  }
