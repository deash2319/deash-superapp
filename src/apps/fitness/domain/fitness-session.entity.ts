import { describeSets, suggestWeight, type WeightSuggestion } from './fitness-progression.entity'
import { findRoutineDay, type Routine, type RoutineExercise } from './fitness-routine.entity'
import { topSet, type CardioEntry, type LiftSet, type Workout } from './fitness-workout.entity'

/** One exercise in a workout: what the routine plans, what is done, and last time's sets. */
export type SessionExercise = {
  exerciseId: string
  plan: RoutineExercise | null
  done: LiftSet[]
  last: LiftSet[]
}

const bySetNo = (a: LiftSet, b: LiftSet) => a.setNo - b.setNo

/** The sets of an exercise from the most recent other workout that had it. */
export const lastSetsFor = (
  exerciseId: string,
  excludeWorkoutId: string | null,
  sets: readonly LiftSet[],
  workouts: readonly Workout[],
) => {
  const earlier = sets.filter(
    (set) => set.exerciseId === exerciseId && set.workoutId !== excludeWorkoutId,
  )
  const latest = workouts
    .filter((workout) => earlier.some((set) => set.workoutId === workout.id))
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0]
  return latest ? earlier.filter((set) => set.workoutId === latest.id).sort(bySetNo) : []
}

/** The routine day's exercises in order, then any others logged in this workout. */
export const sessionExercises = (
  workout: Workout,
  routine: Routine | null,
  sets: readonly LiftSet[],
  workouts: readonly Workout[],
): SessionExercise[] => {
  const day = findRoutineDay(routine, workout.routineDayId)
  const done = sets.filter((set) => set.workoutId === workout.id)
  const ids = [
    ...new Set([
      ...(day?.exercises.map((e) => e.exerciseId) ?? []),
      ...done.map((set) => set.exerciseId),
    ]),
  ]
  return ids.map((exerciseId) => ({
    exerciseId,
    plan: day?.exercises.find((e) => e.exerciseId === exerciseId) ?? null,
    done: done.filter((set) => set.exerciseId === exerciseId).sort(bySetNo),
    last: lastSetsFor(exerciseId, workout.id, sets, workouts),
  }))
}

/** What to try today: the routine's plan if there is one, or last time's sets repeated. */
export const suggestionFor = (
  { plan, last }: SessionExercise,
  stepKg: number,
  /** The lift loads an area marked as injured, so it never goes up. */
  loadsInjury = false,
): WeightSuggestion =>
  suggestWeight(
    last,
    plan ?? {
      sets: Math.max(1, last.length),
      repsHigh: Math.max(0, ...last.map((set) => set.reps)),
      targetKg: null,
    },
    stepKg,
    loadsInjury,
  )

/** "Last time 60 kg × 8, 8, 8." with nothing when the exercise is new. */
export const lastTimeText = (last: readonly LiftSet[], isBodyweight = false) =>
  last.length > 0 ? `Last time ${describeSets(last, isBodyweight)}.` : ''

/** The top set's weight in each of the last `count` workouts with the exercise, oldest first. */
export const topSetHistory = (
  exerciseId: string,
  sets: readonly LiftSet[],
  workouts: readonly Workout[],
  count = 6,
) =>
  [...workouts]
    .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
    .flatMap((workout) => {
      const best = topSet(
        sets.filter((set) => set.workoutId === workout.id && set.exerciseId === exerciseId),
      )
      return best
        ? [{ workoutId: workout.id, startedAt: workout.startedAt, weightKg: best.weightKg }]
        : []
    })
    .slice(-count)

/** The activity logged last, which the cardio form opens on; null when there is none yet. */
export const lastCardioActivity = (
  entries: readonly CardioEntry[],
  workouts: readonly Workout[],
) => {
  const startOf = new Map(workouts.map((workout) => [workout.id, workout.startedAt.getTime()]))
  const byNewest = (a: CardioEntry, b: CardioEntry) =>
    (startOf.get(b.workoutId) ?? 0) - (startOf.get(a.workoutId) ?? 0)
  return entries.toSorted(byNewest)[0]?.activity ?? null
}
