import type { SetEffort } from './fitness.constants'
import type { LiftSet } from './fitness-workout.entity'

/** Close enough to call it the same set: two reps either way, or ten seconds of a hold. */
const REPS_APART = 2
const SECONDS_APART = 10

/** What a set needs to be compared with earlier ones; one not logged yet has no id. */
type SetToCompare = Pick<
  LiftSet,
  'exerciseId' | 'weightKg' | 'reps' | 'durationSeconds' | 'doneAt'
> & { id?: string }

const isAlike = (a: SetToCompare, b: SetToCompare) =>
  a.exerciseId === b.exerciseId &&
  a.weightKg === b.weightKg &&
  Math.abs(a.reps - b.reps) <= REPS_APART &&
  Math.abs((a.durationSeconds ?? 0) - (b.durationSeconds ?? 0)) <= SECONDS_APART

/**
 * How hard a set left blank most likely was: what was said of the newest earlier set like it
 * (Deon, 30 Dec). Null with none, never a guess.
 */
export const effortFromBefore = (
  set: SetToCompare,
  history: readonly LiftSet[],
): SetEffort | null => {
  const alike = history.filter(
    (other) =>
      other.effort && other.id !== set.id && other.doneAt < set.doneAt && isAlike(set, other),
  )
  const newest = alike.toSorted((a, b) => b.doneAt.getTime() - a.doneAt.getTime())[0]
  return newest?.effort ?? null
}

/** The effort of each set where it is known, said or from before; blanks with no match are left out. */
export const knownEfforts = (sets: readonly LiftSet[], history: readonly LiftSet[]): SetEffort[] =>
  sets.flatMap((set) => set.effort ?? effortFromBefore(set, history) ?? [])
