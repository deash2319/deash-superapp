import {
  exerciseFromLibrary,
  isSameExercise,
  LIBRARY_KEYS,
  type Exercise,
} from './fitness-exercise.entity'
import { isActiveInjury, type Injury } from './fitness-injury.entity'

/**
 * Every lift the coach may plan: the household's own list, then the rest of the library, which is
 * added to the list only when a plan that uses it is taken. Each carries a key the coach can name:
 * lifts the household made itself get one for this request (`own_1`).
 *
 * `unchecked` are left out: they have no body areas set, so with an injury recorded nothing could
 * tell whether they load it.
 */
export const coachLifts = (
  exercises: readonly Exercise[],
  injuries: readonly Injury[],
  newId: () => string,
): { lifts: Exercise[]; unchecked: Exercise[] } => {
  const isInjured = injuries.some(isActiveInjury)
  const isUnchecked = (exercise: Exercise) =>
    isInjured && exercise.libraryKey === null && exercise.loadedAreas.length === 0
  const own = exercises.filter((exercise) => exercise.libraryKey === null)
  const household = exercises
    .filter((exercise) => !isUnchecked(exercise))
    .map((exercise) =>
      exercise.libraryKey === null
        ? { ...exercise, libraryKey: `own_${own.indexOf(exercise) + 1}` }
        : exercise,
    )
  const library = LIBRARY_KEYS.map((key) => exerciseFromLibrary(key, newId())).filter(
    (lift) =>
      !exercises.some(
        (exercise) => exercise.libraryKey === lift.libraryKey || isSameExercise(exercise, lift),
      ),
  )
  return { lifts: [...household, ...library], unchecked: exercises.filter(isUnchecked) }
}
