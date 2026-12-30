import { expect, it } from 'vitest'
import type { Routine } from './fitness-routine.entity'
import { daysUpNext, usualLiftKcal } from './fitness-up-next.entity'
import type { Workout } from './fitness-workout.entity'

const workout = (day: number, routineDayId: string | null, kcal: number | null): Workout => ({
  id: `w${day}`,
  personId: 'p1',
  kind: 'lift',
  name: 'Gym',
  routineDayId,
  startedAt: new Date(2026, 11, day, 18),
  endedAt: new Date(2026, 11, day, 19),
  note: '',
  calories: kcal === null ? null : { kcal, source: 'formula' },
})
const routine: Routine = {
  id: 'r1',
  personId: 'p1',
  name: 'Three days',
  goal: 'muscle',
  daysPerWeek: 3,
  startedOn: '2026-12-01',
  madeBy: 'manual',
  summary: '',
  isActive: true,
  days: ['Push', 'Pull', 'Legs'].map((name) => ({ id: name, name, exercises: [] })),
}

it('starts from the day after the last one done', () => {
  expect(daysUpNext(routine, [workout(1, 'Push', 300)])).toEqual(['Pull', 'Legs', 'Push'])
  expect(daysUpNext(routine, [])).toEqual(['Push', 'Pull', 'Legs'])
  expect(daysUpNext(null, [])).toEqual([])
})

it('takes the usual burn from recent lifting', () => {
  expect(
    usualLiftKcal([workout(1, null, 300), workout(2, null, 341), workout(3, null, null)]),
  ).toBe(320)
  expect(usualLiftKcal([])).toBeNull()
})
