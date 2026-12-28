import type { Workout } from './fitness-workout.entity'

/**
 * Calories burnt on each day, from the estimate kept on each workout whatever made it (typed in,
 * worked out or the coach's). Null on a day with no workout; a workout without an estimate counts
 * nothing. `dayOf` turns an instant into the person's own day.
 */
export const burntByDay = (
  workouts: readonly Workout[],
  days: readonly string[],
  dayOf: (instant: Date) => string,
): (number | null)[] =>
  days.map((day) => {
    const onDay = workouts.filter((workout) => dayOf(workout.startedAt) === day)
    if (onDay.length === 0) return null
    return onDay.reduce((total, workout) => total + (workout.calories?.kcal ?? 0), 0)
  })
