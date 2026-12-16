import { describe, expect, it } from 'vitest'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import { createMemoryFoodEntryRepository } from './macros-food-entry.memory-repository'

const entry: FoodEntry = {
  id: 'e1',
  personId: 'p1',
  eatenOn: '2026-12-12',
  eatenAt: new Date(2026, 11, 12, 12),
  meal: 'lunch',
  name: 'Laksa',
  eatenPercent: null,
  nutrition: { calories: 590, proteinG: 22, carbsG: 60, fatG: 28 },
  estimateSource: 'manual',
  aiConfidence: null,
  note: null,
  photoPath: null,
  photoUrl: null,
}

describe('memory food entry repository', () => {
  it('hides a soft-deleted entry from every read but keeps it to restore', async () => {
    const repo = createMemoryFoodEntryRepository([entry])
    await repo.softDelete('e1')
    expect(await repo.findById('e1')).toBeNull()
    expect(await repo.listForPerson('p1', '2026-12-01')).toEqual([])
    expect(await repo.restore('e1')).toBe(true)
    expect(await repo.findById('e1')).toEqual(entry)
  })

  it('will not restore an entry that was never deleted', async () => {
    expect(await createMemoryFoodEntryRepository([entry]).restore('e1')).toBe(false)
  })
})
