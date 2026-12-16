import { describe, expect, it } from 'vitest'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import { deleteFoodEntry, restoreFoodEntry } from './macros-delete-food-entry.use-case'
import { createMemoryFoodEntryRepository } from './macros-food-entry.memory-repository'

const entry: FoodEntry = {
  id: 'e1',
  personId: 'p1',
  eatenOn: '2026-12-12',
  eatenAt: new Date(2026, 11, 12, 8),
  meal: 'breakfast',
  name: 'Kaya toast',
  eatenPercent: null,
  nutrition: { calories: 340, proteinG: 8, carbsG: 45, fatG: 14 },
  estimateSource: 'manual',
  aiConfidence: null,
  note: null,
  photoPath: null,
  photoUrl: null,
}

describe('deleteFoodEntry', () => {
  it('hides the food, and Undo brings it back', async () => {
    const entries = createMemoryFoodEntryRepository([entry])
    expect(await deleteFoodEntry({ entries })('e1')).toEqual({ ok: true, value: undefined })
    expect(await entries.listForPerson('p1', '2026-12-01')).toEqual([])
    expect(await restoreFoodEntry({ entries })('e1')).toEqual({ ok: true, value: undefined })
    expect(await entries.listForPerson('p1', '2026-12-01')).toEqual([entry])
  })

  it('says when the food is already gone', async () => {
    const entries = createMemoryFoodEntryRepository()
    expect(await deleteFoodEntry({ entries })('e1')).toEqual({ ok: false, error: 'not-found' })
    expect(await restoreFoodEntry({ entries })('e1')).toEqual({ ok: false, error: 'not-found' })
  })
})
