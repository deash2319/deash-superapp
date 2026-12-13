import { addExercise } from '../application/fitness-add-exercise.use-case'
import { deleteInjury } from '../application/fitness-delete-injury.use-case'
import { deleteRepMax } from '../application/fitness-delete-rep-max.use-case'
import { deleteSet } from '../application/fitness-delete-set.use-case'
import { deleteWorkout } from '../application/fitness-delete-workout.use-case'
import { finishWorkout } from '../application/fitness-finish-workout.use-case'
import { EMPTY_OVERVIEW, getOverview } from '../application/fitness-get-overview.use-case'
import { logBodyWeight } from '../application/fitness-log-body-weight.use-case'
import { logCardio } from '../application/fitness-log-cardio.use-case'
import { logSet } from '../application/fitness-log-set.use-case'
import { createMemoryFitnessRepositories } from '../application/fitness-rows.memory-repository'
import { saveInjury } from '../application/fitness-save-injury.use-case'
import { saveRepMax } from '../application/fitness-save-rep-max.use-case'
import { setCalories } from '../application/fitness-set-calories.use-case'
import { startWorkout } from '../application/fitness-start-workout.use-case'
import type { FitnessDeps, FitnessRepositories, NewId, Now } from '../application/fitness.ports'
import { createFitnessMocks, MOCK_PERSON_ID } from '../infrastructure/fitness.mocks'

export type { NewExercise } from '../application/fitness-add-exercise.use-case'
export type { FitnessOverview } from '../application/fitness-get-overview.use-case'
export type { WorkoutStart } from '../application/fitness-start-workout.use-case'
export { EMPTY_OVERVIEW }

type FitnessContainerOptions = { personId: string; newId?: NewId; now?: Now }

/** Composition root: gives every use case the repositories it runs on. */
export const createFitnessContainer = (
  repositories: FitnessRepositories,
  { personId, newId = () => crypto.randomUUID(), now = () => new Date() }: FitnessContainerOptions,
) => {
  const deps: FitnessDeps = { ...repositories, personId, newId, now }
  return {
    getOverview: getOverview(deps),
    startWorkout: startWorkout(deps),
    logSet: logSet(deps),
    deleteSet: deleteSet(deps),
    finishWorkout: finishWorkout(deps),
    logCardio: logCardio(deps),
    setCalories: setCalories(deps),
    deleteWorkout: deleteWorkout(deps),
    addExercise: addExercise(deps),
    saveRepMax: saveRepMax(deps),
    deleteRepMax: deleteRepMax(deps),
    saveInjury: saveInjury(deps),
    deleteInjury: deleteInjury(deps),
    logBodyWeight: logBodyWeight(deps),
  }
}

export type FitnessContainer = ReturnType<typeof createFitnessContainer>

/** What the mock phase starts from: the sample training, or nothing at all. */
export type FitnessMockStart = 'sample' | 'empty'

/**
 * The same use cases on memory repositories, built in the browser so nothing reaches the
 * database while the screens are reviewed. Supabase repositories replace these later.
 */
export const createMockFitnessContainer = (start: FitnessMockStart, now: Date) =>
  createFitnessContainer(
    createMemoryFitnessRepositories(start === 'sample' ? createFitnessMocks(now) : {}),
    { personId: MOCK_PERSON_ID },
  )
