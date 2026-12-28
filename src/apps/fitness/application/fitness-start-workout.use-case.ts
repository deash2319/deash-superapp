import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { isOpenWorkout, type Workout } from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

/** Which routine day the workout follows, if any, and what to call it. */
export type WorkoutStart = { name: string; routineDayId: string | null }

/** Starts a lifting session now. A person has one open workout at a time, like the database. */
export const startWorkout =
  ({ workouts, personId, newId, now }: FitnessDeps) =>
  async ({ name, routineDayId }: WorkoutStart): Promise<Result<Workout, FitnessError>> => {
    const open = (await workouts.list()).find(
      (workout) => workout.personId === personId && isOpenWorkout(workout),
    )
    if (open) return { ok: false, error: 'workout-open' }
    const workout: Workout = {
      id: newId(),
      personId,
      kind: 'lift',
      name: name.trim().slice(0, 60) || 'Workout',
      routineDayId,
      startedAt: now(),
      endedAt: null,
      note: '',
      calories: null,
    }
    await workouts.save(workout)
    return { ok: true, value: workout }
  }
