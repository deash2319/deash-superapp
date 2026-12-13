import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { latestBodyWeight } from '../domain/fitness-body-weight.entity'
import { liftingCalories } from '../domain/fitness-calories.entity'
import { isOpenWorkout, workoutMinutes, type Workout } from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

/**
 * Ends the workout now and works out calories burnt from its length and the newest body weight.
 * With no body weight the figure is left empty for the person or the coach to fill in.
 */
export const finishWorkout =
  ({ workouts, bodyWeights, personId, now }: FitnessDeps) =>
  async (workoutId: string): Promise<Result<Workout, FitnessError>> => {
    const workout = await workouts.findById(workoutId)
    if (!workout || workout.personId !== personId) return { ok: false, error: 'not-found' }
    if (!isOpenWorkout(workout)) return { ok: false, error: 'no-open-workout' }

    const ended = { ...workout, endedAt: now() }
    const weight = latestBodyWeight(
      (await bodyWeights.list()).filter((w) => w.personId === personId),
    )
    const finished: Workout = {
      ...ended,
      calories:
        workout.calories ??
        (weight
          ? {
              kcal: liftingCalories(weight.weightKg, workoutMinutes(ended, now())),
              source: 'formula',
            }
          : null),
    }
    await workouts.save(finished)
    return { ok: true, value: finished }
  }
