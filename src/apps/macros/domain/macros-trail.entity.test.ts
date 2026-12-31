import { describe, expect, it } from 'vitest'
import type { FoodEntry } from './macros-food-entry.entity'
import {
  matchesTrail,
  plateRadius,
  spreadMeals,
  timeShare,
  trailWeeks,
} from './macros-trail.entity'

const entry = (
  day: number,
  hour: number,
  calories: number,
  change: Partial<FoodEntry> = {},
): FoodEntry => ({
  id: `${day}-${hour}`,
  personId: 'p1',
  eatenOn: `2026-12-${day}`,
  eatenAt: new Date(2026, 11, day, hour),
  meal: 'lunch',
  name: 'Chicken rice',
  eatenPercent: null,
  nutrition: { calories, proteinG: 20, carbsG: 0, fatG: 0 },
  estimateSource: 'manual',
  aiConfidence: null,
  note: null,
  photoPath: null,
  photoUrl: null,
  ...change,
})

describe('trailWeeks', () => {
  const nets: Record<string, number> = { '2026-12-28': -400, '2026-12-29': 100 }
  const weeks = trailWeeks({
    entries: [entry(29, 19, 700), entry(29, 8, 300), entry(28, 12, 1600)],
    since: '2026-12-24',
    today: '2026-12-30',
    netOf: (day) => nets[day] ?? null,
  })

  it('goes newest first, by week from Monday, up to today', () => {
    expect(weeks.map(({ monday }) => monday)).toEqual(['2026-12-28', '2026-12-21'])
    expect(weeks[0]?.days.map(({ dateKey }) => dateKey)).toEqual([
      '2026-12-30',
      '2026-12-29',
      '2026-12-28',
    ])
  })

  it('adds up each week, passing over a day that isn’t counted', () => {
    const [today, tuesday, monday] = weeks[0]?.days ?? []
    expect(monday).toMatchObject({ from: 0, to: -400, isCounted: true, calories: 1600 })
    expect(tuesday).toMatchObject({ from: -400, to: -300, proteinG: 40 })
    expect(tuesday?.entries.map(({ eatenAt }) => eatenAt.getHours())).toEqual([8, 19])
    expect(today).toMatchObject({ from: -300, to: -300, isCounted: false })
    expect(weeks[0]?.total).toBe(-300)
  })
})

it('matches names, parts and kinds of food', () => {
  const rice = entry(29, 12, 600, {
    parts: [{ name: 'Cucumber', kind: 'vegetables', servedIn: 'plate', grams: 40, calories: 5 }],
  })
  expect(matchesTrail(rice, { search: ' CHICKEN', kind: null })).toBe(true)
  expect(matchesTrail(rice, { search: 'cucum', kind: 'vegetables' })).toBe(true)
  expect(matchesTrail(rice, { search: 'laksa', kind: null })).toBe(false)
  expect(matchesTrail(entry(29, 12, 600), { search: '', kind: 'fruit' })).toBe(false)
})

it('places meals from 6 am to midnight, sized by calories', () => {
  expect(timeShare(new Date(2026, 11, 29, 6))).toBe(0)
  expect(timeShare(new Date(2026, 11, 29, 15))).toBe(0.5)
  expect(timeShare(new Date(2026, 11, 29, 1))).toBe(0)
  expect([plateRadius(50), plateRadius(500), plateRadius(3000)]).toEqual([11, 19.2, 24])
})

it('keeps meals at the same time apart, and inside the row', () => {
  const spread = spreadMeals(
    [
      { x: 190, r: 10 },
      { x: 190, r: 10 },
      { x: 0, r: 10 },
    ],
    200,
  )
  expect(spread.map(({ x }) => x)).toEqual([11, 164, 189])
})
