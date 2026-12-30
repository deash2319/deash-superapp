import { isBodyweight, isTimed, type Exercise } from './fitness-exercise.entity'
import { estimateThreeRepMax, latestMaxes, type RepMax } from './fitness-rep-max.entity'
import { MAX_REPS_FOR_MAX } from './fitness.constants'
import { toDayKey } from './fitness-day.entity'
import { holdText, topSet, type LiftSet, type Workout } from './fitness-workout.entity'

/*
 * Progress around the 3-rep max, which is how Deon tests himself (30 Dec). Longer sets count too,
 * through an estimate, so a day of eights shows progress as well.
 */

const REPS_FOR_BEST = 3
/** How old a set may be, next to the newest one, to still say what someone can lift. */
const RECENT_MS = 12 * 7 * 24 * 60 * 60 * 1000
/** Lighter than this share of the best is a warm-up, and no record. */
const WARM_UP_SHARE = 0.8

const toHalfKg = (kg: number) => Math.round(kg * 2) / 2

/** What one set says about three reps; past ten reps the estimate says little, so just its weight. */
const threeRepKg = ({ reps, weightKg }: Pick<LiftSet, 'reps' | 'weightKg'>) =>
  reps <= MAX_REPS_FOR_MAX ? estimateThreeRepMax({ reps, weightKg }) : weightKg

/** The highest estimate of the sets, to the half kilo; null when none has reps and weight. */
const bestEstimate = (sets: readonly Pick<LiftSet, 'reps' | 'weightKg'>[]) => {
  const counted = sets.filter((set) => set.weightKg > 0 && set.reps > 0)
  return counted.length === 0 ? null : toHalfKg(Math.max(...counted.map(threeRepKg)))
}

const setsOfExercise = (sets: readonly LiftSet[], exerciseId: string) =>
  sets.filter((set) => set.exerciseId === exerciseId)

export type ThreeRepBest = {
  /** The heaviest weight done for three or more, logged or typed in, and the day. */
  best: { weightKg: number; on: string } | null
  /** About what three reps would be, longer sets counted. */
  estimateKg: number
  /** The newest max typed in, to edit. */
  typed: RepMax | null
}

/** Where one exercise stands for three reps, or null with nothing to go on. */
export const threeRepBest = (
  exerciseId: string,
  sets: readonly LiftSet[],
  maxes: readonly RepMax[],
): ThreeRepBest | null => {
  const mine = setsOfExercise(sets, exerciseId)
  const typed = latestMaxes(maxes).get(exerciseId) ?? null
  const estimateKg = bestEstimate(typed ? [...mine, typed] : mine)
  if (estimateKg === null) return null
  const candidates = [
    ...mine.map((set) => ({ ...set, on: toDayKey(set.doneAt) })),
    ...(typed ? [{ ...typed, on: typed.testedOn }] : []),
  ].filter((one) => one.reps >= REPS_FOR_BEST && one.weightKg > 0)
  const heaviest = candidates.toSorted(
    (a, b) => b.weightKg - a.weightKg || a.on.localeCompare(b.on),
  )[0]
  return {
    best: heaviest ? { weightKg: heaviest.weightKg, on: heaviest.on } : null,
    estimateKg,
    typed,
  }
}

/** The estimated 3-rep max in each of the last `count` workouts with the exercise, oldest first. */
export const threeRepHistory = (
  exerciseId: string,
  sets: readonly LiftSet[],
  workouts: readonly Workout[],
  count = 6,
) =>
  workouts
    .toSorted((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
    .flatMap((workout) => {
      const weightKg = bestEstimate(
        setsOfExercise(sets, exerciseId).filter((set) => set.workoutId === workout.id),
      )
      return weightKg === null
        ? []
        : [{ workoutId: workout.id, startedAt: workout.startedAt, weightKg }]
    })
    .slice(-count)

/**
 * A 3-rep max for each lift the coach may plan by weight: from recent sets and the newest max
 * typed in, whichever is higher. Bodyweight exercises and holds have none, since their weight is
 * only what was added.
 */
export const threeRepMaxes = (
  exercises: readonly Exercise[],
  sets: readonly LiftSet[],
  maxes: readonly RepMax[],
): ReadonlyMap<string, Pick<RepMax, 'reps' | 'weightKg'>> => {
  const typed = latestMaxes(maxes)
  return new Map(
    exercises
      .filter((exercise) => !isBodyweight(exercise) && !isTimed(exercise))
      .flatMap((exercise) => {
        const mine = setsOfExercise(sets, exercise.id)
        const max = typed.get(exercise.id)
        const newest = Math.max(
          ...mine.map((set) => set.doneAt.getTime()),
          max ? Date.parse(max.testedOn) : 0,
        )
        const recent = [
          ...mine.filter((set) => set.doneAt.getTime() >= newest - RECENT_MS),
          ...(max && Date.parse(max.testedOn) >= newest - RECENT_MS ? [max] : []),
        ]
        const weightKg = bestEstimate(recent)
        return weightKg === null ? [] : [[exercise.id, { reps: REPS_FOR_BEST, weightKg }] as const]
      }),
  )
}

const mostReps = (sets: readonly LiftSet[]) => Math.max(0, ...sets.map((set) => set.reps))
const longest = (sets: readonly LiftSet[]) =>
  Math.max(0, ...sets.map((set) => set.durationSeconds ?? 0))
const withAdded = (kg: number) => (kg > 0 ? ` with +${kg} kg` : '')

/**
 * What a set just done beats, in a few words, or nothing. The first time with an exercise or a
 * weight is no record, and neither is a warm-up.
 */
export const recordText = (
  exercise: Exercise,
  set: LiftSet,
  allEarlier: readonly LiftSet[],
  maxes: readonly RepMax[],
) => {
  const earlier = setsOfExercise(allEarlier, exercise.id).filter((other) => other.id !== set.id)
  const atLeastAsHeavy = earlier.filter((other) => other.weightKg >= set.weightKg)
  const isKnownWeight = earlier.some((other) => other.weightKg === set.weightKg)
  if (set.durationSeconds) {
    return isKnownWeight && set.durationSeconds > longest(atLeastAsHeavy)
      ? `Longest hold${withAdded(set.weightKg)}: ${holdText(set.durationSeconds)}`
      : ''
  }
  const isAdded = isBodyweight(exercise)
  const forThree = [...earlier, ...maxes.filter((max) => max.exerciseId === exercise.id)].filter(
    (one) => one.reps >= REPS_FOR_BEST,
  )
  const bestKg = Math.max(0, ...forThree.map((one) => one.weightKg))
  if (forThree.length > 0 && set.reps >= REPS_FOR_BEST && set.weightKg > bestKg) {
    return `New 3-rep best: ${isAdded ? '+' : ''}${set.weightKg} kg`
  }
  const isWarmUp = !isAdded && set.weightKg < bestKg * WARM_UP_SHARE
  if (!isKnownWeight || isWarmUp || set.reps <= mostReps(atLeastAsHeavy)) return ''
  return isAdded
    ? `Most reps${withAdded(set.weightKg)}: ${set.reps}`
    : `Most reps at ${set.weightKg} kg: ${set.reps}`
}

/** The bests of a bodyweight exercise or a hold, which have no weight to chart. */
export const bestLines = (exercise: Exercise, sets: readonly LiftSet[]) => {
  const mine = setsOfExercise(sets, exercise.id)
  const plain = mine.filter((set) => set.weightKg === 0)
  const added = mine.filter((set) => set.weightKg > 0)
  if (isTimed(exercise)) {
    const heaviest = topSet(added)
    return [
      plain.length > 0 ? `Longest hold: ${holdText(longest(plain))}` : '',
      heaviest?.durationSeconds
        ? `Longest hold${withAdded(heaviest.weightKg)}: ${holdText(heaviest.durationSeconds)}`
        : '',
    ].filter(Boolean)
  }
  const forThree = added.filter((set) => set.reps >= REPS_FOR_BEST)
  return [
    plain.length > 0 ? `Most reps with no added weight: ${mostReps(plain)}` : '',
    forThree.length > 0
      ? `Most added weight for 3 reps: +${Math.max(...forThree.map((set) => set.weightKg))} kg`
      : '',
  ].filter(Boolean)
}
