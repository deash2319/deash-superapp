import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import type { DeletedWorkout } from './fitness-restore-workout.use-case'
import type { FitnessDeps } from './fitness.ports'

/**
 * Deletes a workout with its sets and cardio, so history and charts stop counting them. Says what
 * went, which is what `restoreWorkout` needs to undo it.
 */
export const deleteWorkout =
  ({ workouts, liftSets, cardioEntries, personId }: FitnessDeps) =>
  async (id: string): Promise<Result<DeletedWorkout, FitnessError>> => {
    const workout = await workouts.findById(id)
    if (!workout || workout.personId !== personId) return { ok: false, error: 'not-found' }
    const [sets, entries] = await Promise.all([liftSets.list(), cardioEntries.list()])
    const setIds = sets.filter((set) => set.workoutId === id).map((set) => set.id)
    const entryIds = entries.filter((entry) => entry.workoutId === id).map((entry) => entry.id)
    await Promise.all([
      ...setIds.map((setId) => liftSets.remove(setId)),
      ...entryIds.map((entryId) => cardioEntries.remove(entryId)),
    ])
    await workouts.remove(id)
    return { ok: true, value: { workoutId: id, setIds, entryIds } }
  }
