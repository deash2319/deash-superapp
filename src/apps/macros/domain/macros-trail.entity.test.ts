import { describe, expect, it } from 'vitest'
import type { Meal } from './macros.constants'
import type { FoodEntry } from './macros-food-entry.entity'
import { matchesTrail, placeMeals, plateRadius, trailWeeks } from './macros-trail.entity'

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
    expect(weeks[0]).toMatchObject({ total: -300, counted: 2, average: -150 })
    expect(weeks[1]).toMatchObject({ total: 0, counted: 0, average: 0 })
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

it('sizes a plate by its calories', () => {
  expect([plateRadius(50), plateRadius(500), plateRadius(3000)]).toEqual([11, 19.2, 24])
})

describe('placeMeals', () => {
  const food = (meal: Meal, r = 10, reach = 1) => ({ meal, r, reach })
  const xs = (foods: ReturnType<typeof food>[], width = 400) =>
    placeMeals(foods, width).map(({ x }) => Math.round(x))

  it('gives breakfast, lunch, dinner and snacks a column each, all as wide', () => {
    expect(xs([food('breakfast'), food('lunch'), food('dinner'), food('snack')])).toEqual([
      50, 150, 250, 350,
    ])
  })

  it('keeps a column in place when a meal is missing, whatever the time or order', () => {
    expect(xs([food('snack'), food('lunch')])).toEqual([350, 150])
  })

  it('stands foods of one meal side by side in the order they were eaten', () => {
    expect(xs([food('snack'), food('snack', 20)])).toEqual([328, 363])
  })

  it('makes them smaller when a column is too narrow, so none leaves it', () => {
    const many = Array.from({ length: 5 }, () => food('dinner', 20, 1.4))
    const placed = placeMeals(many, 240)
    expect(placed[0]?.r).toBeLessThan(20)
    for (const { x, r } of placed) {
      expect(x - r).toBeGreaterThanOrEqual(120)
      expect(x + r * 1.4).toBeLessThanOrEqual(180)
    }
    expect(placed.map(({ x }) => x)).toEqual(placed.map(({ x }) => x).toSorted((a, b) => a - b))
  })
})
