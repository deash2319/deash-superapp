import type { Routine } from './fitness-routine.entity'
import { nextRoutineDay } from './fitness-routine.entity'
import type { Workout } from './fitness-workout.entity'

/** The routine's days from the next one to do, round to the one before it. */
export const daysUpNext = (routine: Routine | null, workouts: readonly Workout[]) => {
  if (!routine) return []
  const next = nextRoutineDay(routine, workouts)
  const at = Math.max(
    0,
    routine.days.findIndex((day) => day.id === next?.id),
  )
  return [...routine.days.slice(at), ...routine.days.slice(0, at)].map((day) => day.name)
}

/** Recent workouts a usual one is worked out from. */
const RECENT = 6

/** What a lifting session usually burns, from the last few; null before there is one. */
export const usualLiftKcal = (workouts: readonly Workout[]) => {
  const recent = workouts
    .filter((workout) => workout.kind === 'lift' && workout.endedAt && workout.calories)
    .toSorted((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
    .slice(0, RECENT)
    .map((workout) => workout.calories?.kcal ?? 0)
  if (recent.length === 0) return null
  return Math.round(recent.reduce((sum, kcal) => sum + kcal, 0) / recent.length / 10) * 10
}
