import type { Result } from '@/lib/result'
import { CATEGORY_OF_MUSCLE_GROUP, type FitnessError } from '../domain/fitness.constants'
import {
  exerciseDraftSchema,
  exerciseFromLibrary,
  isLibraryKey,
  isSameExercise,
  type Exercise,
  type ExerciseDraft,
} from '../domain/fitness-exercise.entity'
import type { FitnessDeps } from './fitness.ports'

/** A lift from the built-in library by its key, or one the person describes. */
export type NewExercise = { libraryKey: string } | { draft: ExerciseDraft }

/**
 * Adds a lift to the household's list. A name is used once per kind of equipment, ignoring
 * case, like the database: dumbbell and barbell bench press are two exercises.
 */
export const addExercise =
  ({ exercises, newId }: FitnessDeps) =>
  async (input: NewExercise): Promise<Result<Exercise, FitnessError>> => {
    let exercise: Exercise
    if ('libraryKey' in input) {
      if (!isLibraryKey(input.libraryKey)) return { ok: false, error: 'invalid-input' }
      exercise = exerciseFromLibrary(input.libraryKey, newId())
    } else {
      const parsed = exerciseDraftSchema.safeParse(input.draft)
      if (!parsed.success) return { ok: false, error: 'invalid-input' }
      const category = CATEGORY_OF_MUSCLE_GROUP[parsed.data.muscleGroup]
      exercise = { id: newId(), ...parsed.data, category, libraryKey: null }
    }

    const existing = await exercises.list()
    const isTaken = existing.some(
      (e) =>
        isSameExercise(e, exercise) ||
        (exercise.libraryKey !== null && e.libraryKey === exercise.libraryKey),
    )
    if (isTaken) return { ok: false, error: 'already-exists' }
    await exercises.save(exercise)
    return { ok: true, value: exercise }
  }
