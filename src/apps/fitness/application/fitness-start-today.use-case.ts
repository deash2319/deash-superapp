import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import type { Routine } from '../domain/fitness-routine.entity'
import { isOpenWorkout, type Workout } from '../domain/fitness-workout.entity'
import { addNewLifts, type NewLift } from './fitness-add-new-lifts.use-case'
import { startWorkout } from './fitness-start-workout.use-case'
import type { FitnessDeps } from './fitness.ports'

/**
 * Starts the workout the coach planned for today. Its plan is kept as a routine of one day that is
 * never active, so the weekly plan stays as it is and does not move on (ADR-0005).
 */
export const startToday =
  (deps: FitnessDeps) =>
  async (
    plan: Routine,
    newLifts: readonly NewLift[] = [],
  ): Promise<Result<Workout, FitnessError>> => {
    if (plan.personId !== deps.personId) return { ok: false, error: 'not-found' }
    const [day, ...others] = plan.days
    if (!day || others.length > 0 || day.exercises.length === 0) {
      return { ok: false, error: 'invalid-input' }
    }
    const [workouts, sameId] = await Promise.all([
      deps.workouts.list(),
      deps.routines.findById(plan.id),
    ])
    const isBusy = workouts.some(
      (workout) => workout.personId === deps.personId && isOpenWorkout(workout),
    )
    if (isBusy) return { ok: false, error: 'workout-open' }
    // The same plan may be sent again after a lost answer; a weekly plan must not be written over.
    if (sameId && (sameId.isActive || sameId.personId !== deps.personId)) {
      return { ok: false, error: 'invalid-input' }
    }
    const days = await addNewLifts(deps)(plan.days, newLifts)
    if (!days) return { ok: false, error: 'invalid-input' }
    await deps.routines.save({ ...plan, days, isActive: false })
    return startWorkout(deps)({ name: day.name, routineDayId: day.id })
  }
