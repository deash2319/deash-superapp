import type { FitnessContainer } from './fitness.container'
import {
  addExerciseAction,
  cancelRestAlertAction,
  deleteInjuryAction,
  deleteRepMaxAction,
  deleteSetAction,
  deleteWorkoutAction,
  draftRoutineAction,
  draftTodayAction,
  estimateCaloriesAction,
  finishWorkoutAction,
  getFormTipsAction,
  getOverviewAction,
  logBodyWeightAction,
  logCardioAction,
  logSetAction,
  updateSetAction,
  restoreWorkoutAction,
  reviseCardioAction,
  reviseLiftingAction,
  saveBodyEntryAction,
  saveInjuryAction,
  saveRepMaxAction,
  saveRoutineAction,
  scheduleRestAlertAction,
  setCaloriesAction,
  startTodayAction,
  startWorkoutAction,
} from './fitness.actions'

/**
 * The live app as the browser sees it. It has the same shape as the container the tests build on
 * sample data, so the screens work with either; here every call is a server action, which runs
 * the use case on the server against the real tables. Safe to import from client components.
 */
export const liveFitness: FitnessContainer = {
  getOverview: async () => {
    const result = await getOverviewAction()
    if (!result.ok) throw new Error(`fitness overview failed: ${result.error}`)
    return result.value
  },
  startWorkout: (start) => startWorkoutAction(start),
  logSet: (set) => logSetAction(set),
  updateSet: (change) => updateSetAction(change),
  deleteSet: (id) => deleteSetAction(id),
  finishWorkout: (id, at) => finishWorkoutAction(id, at),
  logCardio: (cardio) => logCardioAction(cardio),
  setCalories: (change) => setCaloriesAction(change),
  deleteWorkout: (id) => deleteWorkoutAction(id),
  restoreWorkout: (deleted) => restoreWorkoutAction(deleted),
  reviseLifting: (revision) => reviseLiftingAction(revision),
  reviseCardio: (revision) => reviseCardioAction(revision),
  addExercise: (exercise) => addExerciseAction(exercise),
  saveRepMax: (max) => saveRepMaxAction(max),
  deleteRepMax: (id) => deleteRepMaxAction(id),
  saveInjury: (injury) => saveInjuryAction(injury),
  deleteInjury: (id) => deleteInjuryAction(id),
  logBodyWeight: (weight) => logBodyWeightAction(weight),
  saveBodyEntry: (check) => saveBodyEntryAction(check),
  draftRoutine: (request) => draftRoutineAction(request),
  saveRoutine: (routine, newLifts) => saveRoutineAction(routine, newLifts),
  draftToday: (request) => draftTodayAction(request),
  startToday: (plan, newLifts) => startTodayAction(plan, newLifts),
  getFormTips: (exerciseId) => getFormTipsAction(exerciseId),
  estimateCalories: (workoutId) => estimateCaloriesAction(workoutId),
  scheduleRestAlert: (request) => scheduleRestAlertAction(request),
  cancelRestAlert: () => cancelRestAlertAction(),
}
