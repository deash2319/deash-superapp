import { describe, expect, it } from 'vitest'
import type { FoodEntry } from './macros-food-entry.entity'
import { summarizeDay, summarizeWeek } from './macros-summary.entity'

const targets = { calories: 2200, proteinG: 130, carbsG: 250, fatG: 70 }

const entry = (
  id: string,
  eatenOn: string,
  meal: FoodEntry['meal'],
  calories: number,
  hour = 12,
): FoodEntry => ({
  id,
  personId: 'p1',
  eatenOn,
  eatenAt: new Date(`${eatenOn}T${String(hour).padStart(2, '0')}:00:00`),
  meal,
  name: id,
  eatenPercent: null,
  nutrition: { calories, proteinG: 20, carbsG: 30, fatG: 10 },
  estimateSource: 'manual',
  aiConfidence: null,
  note: null,
  photoPath: null,
  photoUrl: null,
})

describe('summarizeDay', () => {
  const day = summarizeDay(
    [
      entry('toast', '2026-12-12', 'breakfast', 340, 8),
      entry('rice', '2026-12-12', 'lunch', 610, 12),
      entry('tea', '2026-12-12', 'snack', 480, 16),
      entry('kopi', '2026-12-12', 'breakfast', 120, 9),
      entry('yesterday', '2026-12-11', 'dinner', 900),
    ],
    '2026-12-12',
    targets,
  )

  it('adds up only that day', () => {
    expect(day.totals.calories).toBe(1550)
    expect(day.caloriesLeft).toBe(650)
    expect(day.percent.proteinG).toBe(62)
  })

  it('groups by meal in order, newest first within a meal', () => {
    expect(day.meals.map((group) => group.meal)).toEqual(['breakfast', 'lunch', 'snack'])
    expect(day.meals[0]?.entries.map((e) => e.id)).toEqual(['kopi', 'toast'])
    expect(day.meals[0]?.calories).toBe(460)
  })
})

describe('summarizeWeek', () => {
  it('averages over logged days and counts days near target', () => {
    const week = summarizeWeek(
      [
        entry('a', '2026-12-12', 'lunch', 2100),
        entry('b', '2026-12-11', 'lunch', 1500),
        entry('old', '2026-12-01', 'lunch', 5000),
      ],
      '2026-12-12',
      targets,
      [],
    )
    expect(week.days).toHaveLength(7)
    expect(week.daysLogged).toBe(2)
    expect(week.average.calories).toBe(1800)
    expect(week.daysNearTarget).toBe(1)
  })

  it('keeps a day the person left out off the averages, but still shows it', () => {
    const week = summarizeWeek(
      [entry('a', '2026-12-12', 'lunch', 2100), entry('b', '2026-12-11', 'lunch', 400)],
      '2026-12-12',
      targets,
      [{ personId: 'p1', day: '2026-12-11', said: 'out', meal: null }],
    )
    expect(week).toMatchObject({ daysLogged: 2, daysCounted: 1, daysNearTarget: 1 })
    expect(week.average.calories).toBe(2100)
    expect(week.days.at(-2)).toMatchObject({ logged: true, isLeftOut: true })
  })
})
