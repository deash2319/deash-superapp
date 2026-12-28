import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { caloriesSchema, type Calories, type Workout } from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

/** Replaces a workout's calories with a figure typed in or estimated by the coach. */
export const setCalories =
  ({ workouts, personId }: FitnessDeps) =>
  async ({
    workoutId,
    calories,
  }: {
    workoutId: string
    calories: Calories | null
  }): Promise<Result<Workout, FitnessError>> => {
    if (calories && !caloriesSchema.safeParse(calories).success) {
      return { ok: false, error: 'invalid-input' }
    }
    const workout = await workouts.findById(workoutId)
    if (!workout || workout.personId !== personId) return { ok: false, error: 'not-found' }
    const updated = { ...workout, calories }
    await workouts.save(updated)
    return { ok: true, value: updated }
  }
