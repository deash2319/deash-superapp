import { expect, it } from 'vitest'
import { answerOn, dayMarkInputSchema, isMainMeal, skippedOn } from './macros-day-mark.entity'

const mark = { personId: 'p1', day: '2026-12-28' }
const marks = [
  { ...mark, said: 'skipped' as const, meal: 'dinner' as const },
  { ...mark, said: 'skipped' as const, meal: 'breakfast' as const },
  { ...mark, said: 'out' as const, meal: null },
  { ...mark, day: '2026-12-29', said: 'skipped' as const, meal: 'lunch' as const },
]

it('knows the meals a day is expected to have', () => {
  expect(
    ['breakfast', 'lunch', 'dinner', 'snack'].map((meal) => isMainMeal(meal as never)),
  ).toEqual([true, true, true, false])
})

it('gives a day its skipped meals in order, and what was said about the whole day', () => {
  expect(skippedOn(marks, '2026-12-28')).toEqual(['breakfast', 'dinner'])
  expect(answerOn(marks, '2026-12-28')).toBe('out')
  expect(answerOn(marks, '2026-12-29')).toBeNull()
})

it('takes a skip only with a meal, an answer only without, and either taken back', () => {
  const isFine = (said: string | null, meal: string | null, day = '2026-12-28') =>
    dayMarkInputSchema.safeParse({ day, said, meal }).success
  expect([isFine('skipped', 'lunch'), isFine('out', null), isFine('all', null)]).toEqual([
    true,
    true,
    true,
  ])
  expect([isFine(null, 'lunch'), isFine(null, null)]).toEqual([true, true])
  expect([
    isFine('skipped', null),
    isFine('out', 'lunch'),
    isFine('skipped', 'snack'),
    isFine('out', null, 'yesterday'),
  ]).toEqual([false, false, false, false])
})
