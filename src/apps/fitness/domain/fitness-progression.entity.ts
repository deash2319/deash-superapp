import type { LiftSet } from './fitness-workout.entity'
import type { RoutineExercise } from './fitness-routine.entity'
import { roundToStep } from './fitness-exercise.entity'

export type WeightSuggestion = {
  weightKg: number | null
  /** `up` after every set reached the top of the rep range; `first` with nothing to go on. */
  reason: 'up' | 'same' | 'first'
}

/**
 * Double progression: stay at a weight until every planned set reaches the top of the rep range,
 * then add one step. Fewer sets than planned, or any set short, means stay.
 */
export const suggestWeight = (
  lastSets: readonly LiftSet[],
  plan: Pick<RoutineExercise, 'sets' | 'repsHigh' | 'targetKg'>,
  stepKg: number,
): WeightSuggestion => {
  if (lastSets.length === 0) return { weightKg: plan.targetKg, reason: 'first' }
  const working = Math.max(...lastSets.map((set) => set.weightKg))
  const atWorking = lastSets.filter((set) => set.weightKg === working)
  const isEarned =
    atWorking.length >= plan.sets && atWorking.every((set) => set.reps >= plan.repsHigh)
  return isEarned
    ? { weightKg: roundToStep(working + stepKg, stepKg), reason: 'up' }
    : { weightKg: working, reason: 'same' }
}

/** "60 kg × 8, 8, 7" for the sets of one exercise, in the order they were done. */
export const describeSets = (sets: readonly LiftSet[]) => {
  if (sets.length === 0) return ''
  const ordered = [...sets].sort((a, b) => a.setNo - b.setNo)
  // Holds read as their seconds: "45 s, 40 s".
  if (ordered.every((set) => set.durationSeconds)) {
    return ordered.map((set) => `${set.durationSeconds} s`).join(', ')
  }
  const weights = new Set(ordered.map((set) => set.weightKg))
  if (weights.size === 1) {
    return `${ordered[0]?.weightKg} kg × ${ordered.map((set) => set.reps).join(', ')}`
  }
  return ordered.map((set) => `${set.weightKg} kg × ${set.reps}`).join(', ')
}
