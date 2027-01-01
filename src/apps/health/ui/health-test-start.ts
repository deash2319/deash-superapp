import { addDays, toDayKey } from '../domain/health-day.entity'
import type { HealthLog } from '../domain/health-log.entity'
import type { HealthStart } from '../domain/health-start.entity'

/** Wednesday 30 December 2026, 2 pm. */
export const TEST_NOW = new Date(2026, 11, 30, 14)
export const TEST_TODAY = toDayKey(TEST_NOW)

/** Made-up numbers: the same food every day, with changes by day (null for nothing logged). */
export const testLog = (
  name: string,
  daysBack: number,
  change: Record<string, number | null> = {},
): HealthLog => ({
  name,
  target: { kcal: 2000, proteinG: 100 },
  foods: Array.from({ length: daysBack + 1 }, (_, back) => addDays(TEST_TODAY, -back)).flatMap(
    (day) => {
      const kcal = day in change ? change[day] : 1900
      return kcal === null || kcal === undefined
        ? []
        : [{ day, kcal, proteinG: 110, meal: 'lunch' as const }]
    },
  ),
  burns: [{ at: new Date(2026, 11, 28, 19), kcal: 300, name: 'Push day' }],
  skips: [],
  answers: {},
})

export const testStart = (change: Partial<HealthStart> = {}): HealthStart => ({
  own: testLog('You', 40, { [TEST_TODAY]: 1200 }),
  other: testLog('Sam', 40, { [TEST_TODAY]: null }),
  weights: [
    { day: '2026-12-16', kg: 70.6 },
    { day: '2026-12-30', kg: 70 },
  ],
  upNext: ['Leg day', 'Pull day'],
  workoutKcal: 340,
  ...change,
})
