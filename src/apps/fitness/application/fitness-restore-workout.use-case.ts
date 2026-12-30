import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import type { Workout } from '../domain/fitness-workout.entity'
import type { RestorableRows } from './fitness-rows.repository'
import type { FitnessDeps } from './fitness.ports'

/** What went when a workout was deleted, so Undo brings back that and nothing deleted before. */
export type DeletedWorkout = { workoutId: string; setIds: string[]; entryIds: string[] }

/** Undoes `deleteWorkout`: the workout, its sets and its cardio are back as they were. */
export const restoreWorkout =
  ({ workouts, liftSets, cardioEntries, personId }: FitnessDeps) =>
  async ({
    workoutId,
    setIds,
    entryIds,
  }: DeletedWorkout): Promise<Result<Workout, FitnessError>> => {
    const workout = await workouts.findDeleted(workoutId)
    // Only finished ones: bringing back an open one could make two open at once.
    if (!workout || workout.personId !== personId || !workout.endedAt) {
      return { ok: false, error: 'not-found' }
    }
    const bringBack =
      <T extends { id: string; workoutId: string }>(rows: RestorableRows<T>) =>
      async (id: string) => {
        const row = await rows.findDeleted(id)
        if (row?.workoutId === workoutId) await rows.restore(id)
      }
    await Promise.all([
      ...setIds.map(bringBack(liftSets)),
      ...entryIds.map(bringBack(cardioEntries)),
    ])
    await workouts.restore(workoutId)
    return { ok: true, value: workout }
  }
