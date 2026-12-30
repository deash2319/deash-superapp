import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import type { Routine } from '../domain/fitness-routine.entity'
import { addNewLifts, type NewLift } from './fitness-add-new-lifts.use-case'
import type { FitnessDeps } from './fitness.ports'

/**
 * Makes a routine the person's plan. The one it replaces is kept, switched off, so its history
 * still makes sense; only one routine is active at a time. Library lifts it uses that the household
 * did not have (`newLifts`) are added to the list.
 */
export const saveRoutine =
  ({ routines, exercises, personId }: FitnessDeps) =>
  async (
    routine: Routine,
    newLifts: readonly NewLift[] = [],
  ): Promise<Result<Routine, FitnessError>> => {
    if (routine.personId !== personId) return { ok: false, error: 'not-found' }
    if (routine.days.length === 0 || routine.days.some((day) => day.exercises.length === 0)) {
      return { ok: false, error: 'invalid-input' }
    }
    const days = await addNewLifts({ exercises })(routine.days, newLifts)
    if (!days) return { ok: false, error: 'invalid-input' }

    const current = (await routines.list()).filter(
      (other) => other.personId === personId && other.isActive && other.id !== routine.id,
    )
    for (const other of current) await routines.save({ ...other, isActive: false })
    const saved = { ...routine, days, isActive: true }
    await routines.save(saved)
    return { ok: true, value: saved }
  }
