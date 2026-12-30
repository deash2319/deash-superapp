import { repsText, setText, type LiftSet } from './fitness-workout.entity'
import type { RoutineExercise } from './fitness-routine.entity'
import { roundToStep } from './fitness-exercise.entity'

export type WeightSuggestion = {
  weightKg: number | null
  /**
   * `up` after every set reached the top of the rep range; `first` with nothing to go on;
   * `injury` where a step up was earned but the lift loads an injured area.
   */
  reason: 'up' | 'same' | 'first' | 'injury'
}

/**
 * Double progression: stay at a weight until every planned set reaches the top of the rep range,
 * then add one step. Fewer sets than planned, or any set short, means stay. A lift that
 * loads an injured area never goes up.
 */
export const suggestWeight = (
  lastSets: readonly LiftSet[],
  plan: Pick<RoutineExercise, 'sets' | 'repsHigh' | 'targetKg'>,
  stepKg: number,
  loadsInjury = false,
): WeightSuggestion => {
  if (lastSets.length === 0) return { weightKg: plan.targetKg, reason: 'first' }
  const working = Math.max(...lastSets.map((set) => set.weightKg))
  const atWorking = lastSets.filter((set) => set.weightKg === working)
  const isEarned =
    atWorking.length >= plan.sets && atWorking.every((set) => set.reps >= plan.repsHigh)
  if (isEarned && loadsInjury) return { weightKg: working, reason: 'injury' }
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
