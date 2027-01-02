import { describe, expect, it } from 'vitest'
import { MAX_WORKOUT_KCAL } from './fitness.constants'
import { cardioCalories, liftingCalories } from './fitness-calories.entity'

const HOUR = 3600
const hourOf = (
  activity: Parameters<typeof cardioCalories>[1]['activity'],
  rest: Partial<Parameters<typeof cardioCalories>[1]> = {},
) => cardioCalories(60, { activity, durationSeconds: HOUR, distanceMeters: null, ...rest })

describe('active calories by formula', () => {
  it('leaves out what the body burns at rest', () => {
    // MET 3.5 for a session of several lifts, less the 1 MET of resting.
    expect(liftingCalories(70, 60)).toBe(175)
  })

  it('burns more for sets that were harder, and the plain figure with none rated', () => {
    // MET 3.5, 5 and 6 less resting, 60 kg, an hour.
    expect(liftingCalories(60, 60, ['easy', 'easy'])).toBe(150)
    expect(liftingCalories(60, 60, ['moderate'])).toBe(240)
    expect(liftingCalories(60, 60, ['hard'])).toBe(300)
    expect(liftingCalories(60, 60, ['easy', 'hard'])).toBe(225)
    expect(liftingCalories(60, 60, [])).toBe(150)
  })

  it('uses running speed', () => {
    // 3 km in 20:10 is 8.9 km/h, about MET 9.2.
    expect(
      cardioCalories(70, { activity: 'run', durationSeconds: 1210, distanceMeters: 3000 }),
    ).toBe(193)
  })

  it('keeps fast running within the table', () => {
    const sprint = { activity: 'run' as const, durationSeconds: 600, distanceMeters: 5000 }
    expect(cardioCalories(70, sprint)).toBe(Math.round(15 * 70 * (600 / HOUR)))
  })

  it('uses walking and cycling speed, whatever the intensity says', () => {
    // 5 km/h is 3.1 mph: MET 3.8. 20 km/h is 12.4 mph: MET 8.
    expect(hourOf('walk', { distanceMeters: 5000 })).toBe(168)
    expect(hourOf('walk', { distanceMeters: 5000, intensity: 'hard' })).toBe(168)
    expect(hourOf('cycle', { distanceMeters: 20_000 })).toBe(420)
  })

  it('goes by intensity when speed says nothing', () => {
    expect(hourOf('swim', { distanceMeters: 1500, intensity: 'easy' })).toBe(288)
    expect(hourOf('swim', { distanceMeters: 1500, intensity: 'moderate' })).toBe(420)
    expect(hourOf('swim', { distanceMeters: 1500, intensity: 'hard' })).toBe(528)
  })

  it('takes an entry from before intensity as moderate', () => {
    expect(hourOf('hiit')).toBe(hourOf('hiit', { intensity: 'moderate' }))
  })

  it('counts the rest of a dance session as standing, not dancing', () => {
    expect(hourOf('dance', { intensity: 'hard', activePercent: 30 })).toBe(171)
    expect(hourOf('dance', { intensity: 'moderate', activePercent: 60 })).toBe(216)
    expect(hourOf('dance', { intensity: 'moderate', activePercent: 80 })).toBe(282)
  })

  it('counts basketball by the time spent moving, the rest as standing', () => {
    const game = { durationSeconds: 4 * HOUR, intensity: 'hard' as const }
    // Compendium 15040, a game: MET 8.
    expect(hourOf('basketball', game)).toBe(1680)
    expect(hourOf('basketball', { ...game, activePercent: 60 })).toBe(1037)
    expect(hourOf('basketball', { intensity: 'moderate' })).toBe(390)
    expect(hourOf('basketball', { intensity: 'easy' })).toBe(300)
  })

  it('never passes what a workout can hold', () => {
    expect(liftingCalories(100, 24 * 60)).toBe(MAX_WORKOUT_KCAL)
    expect(
      cardioCalories(100, { activity: 'run', durationSeconds: 36_000, distanceMeters: 120_000 }),
    ).toBe(MAX_WORKOUT_KCAL)
  })
})
