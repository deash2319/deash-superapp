import {
  exerciseFromLibrary,
  isLibraryKey,
  isSameExercise,
  type Exercise,
} from '../domain/fitness-exercise.entity'
import type { RoutineDay } from '../domain/fitness-routine.entity'
import type { FitnessDeps } from './fitness.ports'

/** A library lift a plan uses that the household did not have yet, with the id the plan gave it. */
export type NewLift = { id: string; libraryKey: string }

/**
 * Adds the library lifts a plan uses to the household's list, and gives the days back pointing at
 * them; at the one already there when someone added it meanwhile. Null, with nothing added, when
 * the plan names a lift nobody knows.
 */
export const addNewLifts =
  ({ exercises }: Pick<FitnessDeps, 'exercises'>) =>
  async (
    days: readonly RoutineDay[],
    newLifts: readonly NewLift[],
  ): Promise<RoutineDay[] | null> => {
    const known = await exercises.list()
    const used = new Set(days.flatMap((day) => day.exercises.map((planned) => planned.exerciseId)))
    const wanted = newLifts.filter((lift) => used.has(lift.id))
    const built = wanted.flatMap(({ id, libraryKey }) =>
      isLibraryKey(libraryKey) ? [exerciseFromLibrary(libraryKey, id)] : [],
    )
    /** The id each new lift ends up with. */
    const idFor = new Map(known.map((exercise) => [exercise.id, exercise.id]))
    const toAdd: Exercise[] = []
    for (const lift of built) {
      const there = known.find(
        (exercise) => exercise.libraryKey === lift.libraryKey || isSameExercise(exercise, lift),
      )
      idFor.set(lift.id, there?.id ?? lift.id)
      if (!there) toAdd.push(lift)
    }
    if ([...used].some((id) => !idFor.has(id))) return null
    await Promise.all(toAdd.map((lift) => exercises.save(lift)))
    return days.map((day) => ({
      ...day,
      exercises: day.exercises.map((planned) => ({
        ...planned,
        exerciseId: idFor.get(planned.exerciseId) ?? planned.exerciseId,
      })),
    }))
  }
