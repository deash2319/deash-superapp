import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import type { Routine } from '../domain/fitness-routine.entity'
import type { FitnessDeps } from './fitness.ports'

/**
 * Makes a routine the person's plan. The one it replaces is kept, switched off, so its history
 * still makes sense; only one routine is active at a time.
 */
export const saveRoutine =
  ({ routines, exercises, personId }: FitnessDeps) =>
  async (routine: Routine): Promise<Result<Routine, FitnessError>> => {
    if (routine.personId !== personId) return { ok: false, error: 'not-found' }
    const known = new Set((await exercises.list()).map((exercise) => exercise.id))
    const isComplete =
      routine.days.length > 0 &&
      routine.days.every(
        (day) =>
          day.exercises.length > 0 && day.exercises.every((e) => known.has(e.exerciseId)),
      )
    if (!isComplete) return { ok: false, error: 'invalid-input' }

    const current = (await routines.list()).filter(
      (other) => other.personId === personId && other.isActive && other.id !== routine.id,
    )
    for (const other of current) await routines.save({ ...other, isActive: false })
    const saved = { ...routine, isActive: true }
    await routines.save(saved)
    return { ok: true, value: saved }
  }
