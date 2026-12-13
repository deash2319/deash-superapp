import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import {
  exerciseDraftSchema,
  exerciseFromLibrary,
  isLibraryKey,
  type Exercise,
  type ExerciseDraft,
} from '../domain/fitness-exercise.entity'
import type { FitnessDeps } from './fitness.ports'

/** A lift from the built-in library by its key, or one the person describes. */
export type NewExercise = { libraryKey: string } | { draft: ExerciseDraft }

/** Adds a lift to the household's list. Names are unique, ignoring case, like the database. */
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
      exercise = { id: newId(), ...parsed.data, libraryKey: null }
    }

    const existing = await exercises.list()
    const isTaken = existing.some(
      (e) =>
        e.name.toLowerCase() === exercise.name.toLowerCase() ||
        (exercise.libraryKey !== null && e.libraryKey === exercise.libraryKey),
    )
    if (isTaken) return { ok: false, error: 'already-exists' }
    await exercises.save(exercise)
    return { ok: true, value: exercise }
  }
