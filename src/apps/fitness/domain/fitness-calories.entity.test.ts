import { describe, expect, it } from 'vitest'
import { MAX_WORKOUT_KCAL } from './fitness.constants'
import { cardioCalories, liftingCalories } from './fitness-calories.entity'

describe('calories by formula', () => {
  it('estimates an hour of lifting at MET 5', () => {
    expect(liftingCalories(70, 60)).toBe(350)
  })

  it('uses running speed', () => {
    // 3 km in 20:10 is 8.9 km/h, about MET 9.2.
    expect(
      cardioCalories(70, { activity: 'run', durationSeconds: 1210, distanceMeters: 3000 }),
    ).toBe(216)
  })

  it('keeps fast running within the table', () => {
    const sprint = { activity: 'run' as const, durationSeconds: 600, distanceMeters: 5000 }
    expect(cardioCalories(70, sprint)).toBe(Math.round(16 * 70 * (600 / 3600)))
  })

  it('never passes what a workout can hold', () => {
    expect(liftingCalories(100, 24 * 60)).toBe(MAX_WORKOUT_KCAL)
    expect(
      cardioCalories(100, { activity: 'run', durationSeconds: 36_000, distanceMeters: 120_000 }),
    ).toBe(MAX_WORKOUT_KCAL)
  })

  it('uses the activity table otherwise', () => {
    expect(
      cardioCalories(80, { activity: 'cycle', durationSeconds: 3600, distanceMeters: null }),
    ).toBe(600)
  })
})
