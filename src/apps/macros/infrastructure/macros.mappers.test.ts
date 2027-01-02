import { describe, expect, it } from 'vitest'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import { fromFoodEntry, fromTargets, toFoodEntry, toTargets } from './macros.mappers'

const ENTRY: FoodEntry = {
  id: 'c0ffee00-0000-4000-8000-000000000001',
  personId: 'p1',
  eatenOn: '2026-12-14',
  eatenAt: new Date('2026-12-14T05:30:00.000Z'),
  meal: 'lunch',
  name: 'Chicken rice',
  eatenPercent: 100,
  nutrition: { calories: 610, proteinG: 30, carbsG: 72.3, fatG: 22 },
  estimateSource: 'ai',
  aiConfidence: 'medium',
  note: null,
  photoPath: null,
  photoUrl: null,
}

describe('food entry mappers', () => {
  it('turns an entry into columns and back without changing it', () => {
    const row = fromFoodEntry(ENTRY)
    expect(row).toMatchObject({ person_id: 'p1', eaten_on: '2026-12-14', protein_g: 30 })
    expect(row.eaten_at).toBe('2026-12-14T05:30:00.000Z')
    expect(toFoodEntry(row)).toEqual(ENTRY)
  })

  it('keeps the parts of a meal, and still shows a meal whose parts it cannot read', () => {
    const parts = [
      { name: 'Rice', kind: 'carbs', servedIn: 'plate', grams: 250, calories: 330 } as const,
    ]
    const row = fromFoodEntry({ ...ENTRY, parts })
    expect(row.parts).toEqual(parts)
    expect(toFoodEntry(row).parts).toEqual(parts)
    expect(toFoodEntry({ ...row, parts: [{ name: 'Rice', kind: 'grain' }] })).toEqual(ENTRY)
  })

  it('reads a bowl from an older meal as a plate: only food or drink is told apart now', () => {
    const bowl = { name: 'Oats', kind: 'carbs', servedIn: 'bowl', grams: 90, calories: 340 }
    const row = { ...fromFoodEntry(ENTRY), parts: [bowl, { ...bowl, servedIn: 'cup' }] }
    expect(toFoodEntry(row).parts?.map(({ servedIn }) => servedIn)).toEqual(['plate', 'cup'])
  })

  it('reads numbers that the database sends as text', () => {
    const row = { ...fromFoodEntry(ENTRY), protein_g: '30.0', carbs_g: '72.3' }
    expect(toFoodEntry(row).nutrition).toEqual(ENTRY.nutrition)
  })

  it('refuses a row it does not understand', () => {
    expect(() => toFoodEntry({ ...fromFoodEntry(ENTRY), meal: 'brunch' })).toThrow()
    expect(() => toFoodEntry(null)).toThrow()
  })
})

describe('target mappers', () => {
  it('turns targets into columns and back', () => {
    const targets = { personId: 'p1', calories: 1900, proteinG: 140, carbsG: 200, fatG: 60 }
    const row = fromTargets(targets)
    expect(row).toEqual({
      person_id: 'p1',
      calories: 1900,
      protein_g: 140,
      carbs_g: 200,
      fat_g: 60,
    })
    expect(toTargets({ ...row, protein_g: '140.0' })).toEqual(targets)
  })
})
