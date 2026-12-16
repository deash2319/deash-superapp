import { describe, expect, it } from 'vitest'
import {
  foodEntryDraftSchema,
  mealForTime,
  recentFoods,
  type FoodEntry,
  type FoodEntryDraft,
} from './macros-food-entry.entity'

const draft: FoodEntryDraft = {
  eatenOn: '2026-12-12',
  eatenAt: new Date(2026, 11, 12, 12, 30),
  meal: 'lunch',
  name: '  Chicken rice ',
  eatenPercent: 100,
  nutrition: { calories: 610, proteinG: 28, carbsG: 75, fatG: 21 },
  estimateSource: 'ai',
  aiConfidence: 'medium',
  note: '',
}

const entry = (id: string, name: string, hour: number): FoodEntry => ({
  id,
  personId: 'p1',
  eatenOn: '2026-12-12',
  eatenAt: new Date(2026, 11, 12, hour),
  meal: 'snack',
  name,
  eatenPercent: null,
  nutrition: { calories: 100, proteinG: 1, carbsG: 2, fatG: 3 },
  estimateSource: 'manual',
  aiConfidence: null,
  note: null,
  photoPath: null,
  photoUrl: null,
})

describe('food entry draft', () => {
  it('trims the name and turns an empty note into none', () => {
    const parsed = foodEntryDraftSchema.parse(draft)
    expect(parsed.name).toBe('Chicken rice')
    expect(parsed.note).toBeNull()
  })

  it('needs a name', () => {
    expect(foodEntryDraftSchema.safeParse({ ...draft, name: ' ' }).success).toBe(false)
  })

  it('keeps confidence for AI estimates only', () => {
    expect(foodEntryDraftSchema.safeParse({ ...draft, estimateSource: 'manual' }).success).toBe(
      false,
    )
  })
})

describe('mealForTime', () => {
  it.each([
    [7, 'breakfast'],
    [12, 'lunch'],
    [16, 'snack'],
    [19, 'dinner'],
    [23, 'snack'],
  ] as const)('puts %i:00 in %s', (hour, meal) => {
    expect(mealForTime(new Date(2026, 11, 12, hour))).toBe(meal)
  })
})

describe('recentFoods', () => {
  it('keeps the newest of each name, newest first', () => {
    const recent = recentFoods(
      [entry('a', 'Kopi', 8), entry('b', 'kopi ', 15), entry('c', 'Kaya toast', 9)],
      5,
    )
    expect(recent.map((food) => food.name)).toEqual(['kopi ', 'Kaya toast'])
  })

  it('stops at the limit', () => {
    expect(recentFoods([entry('a', 'A', 8), entry('b', 'B', 9)], 1)).toHaveLength(1)
  })
})
