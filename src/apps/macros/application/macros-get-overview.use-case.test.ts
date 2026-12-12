import { describe, expect, it } from 'vitest'
import { DEFAULT_TARGETS } from '../domain/macros.constants'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import { createMemoryFoodEntryRepository } from './macros-food-entry.memory-repository'
import { getOverview } from './macros-get-overview.use-case'
import { createMemoryTargetRepository } from './macros-target.memory-repository'

const entry = (id: string, personId: string, eatenOn: string): FoodEntry => ({
  id,
  personId,
  eatenOn,
  eatenAt: new Date(`${eatenOn}T12:00:00`),
  meal: 'lunch',
  name: id,
  portion: null,
  nutrition: { calories: 500, proteinG: 20, carbsG: 60, fatG: 15 },
  estimateSource: 'manual',
  aiConfidence: null,
  note: null,
})

describe('getOverview', () => {
  it("reads only this person's foods since the given day, with default targets", async () => {
    const run = getOverview({
      entries: createMemoryFoodEntryRepository([
        entry('mine', 'p1', '2026-12-12'),
        entry('old', 'p1', '2026-10-01'),
        entry('partner', 'p2', '2026-12-12'),
      ]),
      targets: createMemoryTargetRepository(),
      personId: 'p1',
    })
    const overview = await run('2026-12-01')
    expect(overview.entries.map((e) => e.id)).toEqual(['mine'])
    expect(overview.targets).toEqual(DEFAULT_TARGETS)
    expect(overview.usesDefaultTargets).toBe(true)
  })

  it('uses saved targets without the owner id', async () => {
    const run = getOverview({
      entries: createMemoryFoodEntryRepository(),
      targets: createMemoryTargetRepository([
        { personId: 'p1', calories: 1800, proteinG: 140, carbsG: 150, fatG: 60 },
      ]),
      personId: 'p1',
    })
    expect((await run('2026-12-01')).targets).toEqual({
      calories: 1800,
      proteinG: 140,
      carbsG: 150,
      fatG: 60,
    })
  })
})
