import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import type { FitnessDeps } from './fitness.ports'

/** Deletes a workout with its sets and cardio, so history and charts stop counting them. */
export const deleteWorkout =
  ({ workouts, liftSets, cardioEntries, personId }: FitnessDeps) =>
  async (id: string): Promise<Result<null, FitnessError>> => {
    const workout = await workouts.findById(id)
    if (!workout || workout.personId !== personId) return { ok: false, error: 'not-found' }
    const [sets, entries] = await Promise.all([liftSets.list(), cardioEntries.list()])
    await Promise.all([
      ...sets.filter((set) => set.workoutId === id).map((set) => liftSets.remove(set.id)),
      ...entries.filter((e) => e.workoutId === id).map((e) => cardioEntries.remove(e.id)),
    ])
    await workouts.remove(id)
    return { ok: true, value: null }
  }
