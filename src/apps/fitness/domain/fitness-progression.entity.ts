import { repsText, setText, type LiftSet } from './fitness-workout.entity'
import type { RoutineExercise } from './fitness-routine.entity'
import { floorToStep, roundToStep } from './fitness-exercise.entity'
import { estimateOneRepMax } from './fitness-rep-max.entity'

export type WeightSuggestion = {
  weightKg: number | null
  /**
   * `up` after every set reached the top of the rep range; `first` with nothing to go on;
   * `injury` or `sore` where a step up was earned but the lift loads an injured area, or its
   * muscles feel too sore; `more-reps` when the
   * plan asks for many more reps than were done at last time's weight.
   */
  reason: 'up' | 'same' | 'first' | WeightHold | 'more-reps'
}

/** Why a lift stays at its weight whatever was earned. */
export type WeightHold = 'injury' | 'sore'

/** This many reps short of the plan's lowest, last time's weight is too heavy for today. */
const REPS_SHORT = 3

/**
 * Double progression: stay at a weight until every planned set reaches the top of the rep range,
 * then add one step. Fewer sets than planned, or any set short, means stay. A lift that
 * loads an injured area, or a muscle that feels too sore, never goes up. After a heavy day, a plan with many more reps starts at the
 * weight those reps should allow (Epley), rounded down.
 */
export const suggestWeight = (
  lastSets: readonly LiftSet[],
  plan: Pick<RoutineExercise, 'sets' | 'repsHigh' | 'targetKg'> &
    Partial<Pick<RoutineExercise, 'repsLow'>>,
  stepKg: number,
  hold: WeightHold | null = null,
): WeightSuggestion => {
  if (lastSets.length === 0) return { weightKg: plan.targetKg, reason: 'first' }
  const working = Math.max(...lastSets.map((set) => set.weightKg))
  const atWorking = lastSets.filter((set) => set.weightKg === working)
  const mostReps = Math.max(...atWorking.map((set) => set.reps))
  if (working > 0 && mostReps > 0 && mostReps <= (plan.repsLow ?? 0) - REPS_SHORT) {
    const oneRepKg = estimateOneRepMax({ reps: mostReps, weightKg: working })
    const kg = oneRepKg / estimateOneRepMax({ reps: plan.repsHigh, weightKg: 1 })
    return { weightKg: floorToStep(kg, stepKg), reason: 'more-reps' }
  }
  const isEarned =
    atWorking.length >= plan.sets && atWorking.every((set) => set.reps >= plan.repsHigh)
  if (isEarned && hold) return { weightKg: working, reason: hold }
  return isEarned
    ? { weightKg: roundToStep(working + stepKg, stepKg), reason: 'up' }
    : { weightKg: working, reason: 'same' }
}

/**
 * "60 kg × 8, 8, 7" for the sets of one exercise, in the order they were done; "10, 8 reps" or
 * "+10 kg × 6, 5" for a bodyweight one, and a hold's seconds.
 */
export const describeSets = (sets: readonly LiftSet[], isBodyweight = false) => {
  const ordered = [...sets].sort((a, b) => a.setNo - b.setNo)
  const [first] = ordered
  if (!first) return ''
  const isPlain = !isBodyweight && ordered.every((set) => !set.durationSeconds)
  const one = (set: LiftSet) =>
    isPlain ? `${set.weightKg} kg × ${set.reps}` : setText(set, isBodyweight)
  const isOneWeight = ordered.every((set) => set.weightKg === first.weightKg)
  if (!isOneWeight || ordered.some((set) => set.durationSeconds)) {
    return ordered.map(one).join(', ')
  }
  const reps = ordered.map((set) => set.reps).join(', ')
  if (isPlain) return `${first.weightKg} kg × ${reps}`
  if (first.weightKg > 0) return `+${first.weightKg} kg × ${reps}`
  return ordered.length === 1 ? repsText(first.reps) : repsText(reps)
}
