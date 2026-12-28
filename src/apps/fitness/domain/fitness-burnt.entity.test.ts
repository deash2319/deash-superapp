import { expect, it } from 'vitest'
import { burntByDay } from './fitness-burnt.entity'
import type { Workout } from './fitness-workout.entity'

const workout = (startedAt: string, kcal: number | null): Workout => ({
  id: startedAt,
  personId: 'p1',
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date(startedAt),
  endedAt: null,
  note: '',
  calories: kcal === null ? null : { kcal, source: 'ai' },
})

it('adds up each day’s estimates, and tells a rest day from a workout without one', () => {
  const workouts = [
    workout('2026-12-28T01:00:00Z', 300),
    workout('2026-12-28T09:00:00Z', 120),
    workout('2026-12-27T09:00:00Z', null),
  ]
  const days = ['2026-12-26', '2026-12-27', '2026-12-28']
  expect(burntByDay(workouts, days, (at) => at.toISOString().slice(0, 10))).toEqual([null, 0, 420])
})
