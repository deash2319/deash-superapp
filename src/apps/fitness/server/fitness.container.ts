import { addExercise } from '../application/fitness-add-exercise.use-case'
import { deleteInjury } from '../application/fitness-delete-injury.use-case'
import { deleteRepMax } from '../application/fitness-delete-rep-max.use-case'
import { deleteSet } from '../application/fitness-delete-set.use-case'
import { deleteWorkout } from '../application/fitness-delete-workout.use-case'
import { draftRoutine } from '../application/fitness-draft-routine.use-case'
import { draftToday } from '../application/fitness-draft-today.use-case'
import { estimateCalories } from '../application/fitness-estimate-calories.use-case'
import { finishWorkout } from '../application/fitness-finish-workout.use-case'
import { getFormTips } from '../application/fitness-get-form-tips.use-case'
import { EMPTY_OVERVIEW, getOverview } from '../application/fitness-get-overview.use-case'
import { logBodyWeight } from '../application/fitness-log-body-weight.use-case'
import { logCardio } from '../application/fitness-log-cardio.use-case'
import { logSet } from '../application/fitness-log-set.use-case'
import { updateSet } from '../application/fitness-update-set.use-case'
import { createMemoryFitnessRepositories } from '../application/fitness-rows.memory-repository'
import { createMemoryRestAlerts } from '../application/fitness-rest-alert.memory-repository'
import type { RestAlertRepository } from '../application/fitness-rest-alert.repository'
import {
  cancelRestAlert,
  scheduleRestAlert,
} from '../application/fitness-schedule-rest-alert.use-case'
import { restoreWorkout } from '../application/fitness-restore-workout.use-case'
import { reviseCardio } from '../application/fitness-revise-cardio.use-case'
import { reviseLifting } from '../application/fitness-revise-lifting.use-case'
import { saveBodyEntry } from '../application/fitness-save-body-entry.use-case'
import { saveInjury } from '../application/fitness-save-injury.use-case'
import { saveRepMax } from '../application/fitness-save-rep-max.use-case'
import { saveRoutine } from '../application/fitness-save-routine.use-case'
import { setCalories } from '../application/fitness-set-calories.use-case'
import { startToday } from '../application/fitness-start-today.use-case'
import { startWorkout } from '../application/fitness-start-workout.use-case'
import type {
  FitnessCoach,
  FitnessDeps,
  FitnessRepositories,
  NewId,
  Now,
} from '../application/fitness.ports'
import { createFitnessMocks, MOCK_PERSON_ID } from '../infrastructure/fitness.mocks'

export type { CalorieResult } from '../application/fitness-estimate-calories.use-case'
export type { RoutinePreview } from '../application/fitness-draft-routine.use-case'
export type { FitnessCoach } from '../application/fitness.ports'
export type { NewExercise } from '../application/fitness-add-exercise.use-case'
export type { FitnessOverview } from '../application/fitness-get-overview.use-case'
export type { WorkoutStart } from '../application/fitness-start-workout.use-case'
export type { RestAlertRequest } from '../application/fitness-schedule-rest-alert.use-case'
export { EMPTY_OVERVIEW }

type FitnessContainerOptions = {
  personId: string
  newId?: NewId
  now?: Now
  /** The person's own day; worked out from `now` when left out. */
  today?: () => string
  coach?: FitnessCoach
  /** Where rest timer alerts are asked for; in memory (never sent) when left out. */
  restAlerts?: RestAlertRepository
}

/** Used when no coach is given, such as in tests of the screens: every ask says it is unavailable. */
export const unavailableCoach: FitnessCoach = {
  draftRoutine: async () => ({ ok: false, error: 'coach-unavailable' }),
  planToday: async () => ({ ok: false, error: 'coach-unavailable' }),
  formTips: async () => ({ ok: false, error: 'coach-unavailable' }),
  estimateCalories: async () => ({ ok: false, error: 'coach-unavailable' }),
}

/**
 * Composition root: gives every use case the repositories it runs on. The live app builds it on
 * the server per request, on the Supabase repositories; tests build it on memory ones.
 */
export const createFitnessContainer = (
  repositories: FitnessRepositories,
  {
    personId,
    newId = () => crypto.randomUUID(),
    now = () => new Date(),
    today,
    coach = unavailableCoach,
    restAlerts = createMemoryRestAlerts(),
  }: FitnessContainerOptions,
) => {
  const deps: FitnessDeps = { ...repositories, personId, newId, now, today }
  const coachDeps = { ...deps, coach }
  const alertDeps = { ...deps, restAlerts }
  return {
    getOverview: getOverview(deps),
    startWorkout: startWorkout(deps),
    logSet: logSet(deps),
    updateSet: updateSet(deps),
    deleteSet: deleteSet(deps),
    finishWorkout: finishWorkout(deps),
    logCardio: logCardio(deps),
    setCalories: setCalories(deps),
    deleteWorkout: deleteWorkout(deps),
    restoreWorkout: restoreWorkout(deps),
    reviseLifting: reviseLifting(deps),
    reviseCardio: reviseCardio(deps),
    addExercise: addExercise(deps),
    saveRepMax: saveRepMax(deps),
    deleteRepMax: deleteRepMax(deps),
    saveInjury: saveInjury(deps),
    deleteInjury: deleteInjury(deps),
    logBodyWeight: logBodyWeight(deps),
    saveBodyEntry: saveBodyEntry(deps),
    draftRoutine: draftRoutine(coachDeps),
    saveRoutine: saveRoutine(deps),
    draftToday: draftToday(coachDeps),
    startToday: startToday(deps),
    getFormTips: getFormTips(coachDeps),
    estimateCalories: estimateCalories(coachDeps),
    scheduleRestAlert: scheduleRestAlert(alertDeps),
    cancelRestAlert: cancelRestAlert(alertDeps),
  }
}

export type FitnessContainer = ReturnType<typeof createFitnessContainer>

/** What a test starts from: the sample training, or nothing at all. */
export type FitnessMockStart = 'sample' | 'empty'

/**
 * The same use cases on memory repositories, for tests of the screens. The live app runs them on
 * the server against Supabase instead (see `fitness.actions.ts`).
 */
export const createMockFitnessContainer = (
  start: FitnessMockStart,
  now: Date,
  coach: FitnessCoach = unavailableCoach,
) =>
  createFitnessContainer(
    createMemoryFitnessRepositories(start === 'sample' ? createFitnessMocks(now) : {}),
    { personId: MOCK_PERSON_ID, coach },
  )
