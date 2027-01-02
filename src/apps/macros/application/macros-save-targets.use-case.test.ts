import { describe, expect, it } from 'vitest'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import { createMemoryBurnRepository } from './macros-burn.memory-repository'
import { createMemoryDayMarkRepository } from './macros-day-mark.memory-repository'
import { createMemoryFoodEntryRepository } from './macros-food-entry.memory-repository'
import { getOverview } from './macros-get-overview.use-case'
import { saveTargets } from './macros-save-targets.use-case'
import { createMemoryTargetRepository } from './macros-target.memory-repository'

const setup = () => {
  const targets = createMemoryTargetRepository()
  const overview = getOverview({
    photos: createMemoryPhotoBucket(),
    burns: createMemoryBurnRepository(),
    marks: createMemoryDayMarkRepository(),
    entries: createMemoryFoodEntryRepository(),
    targets,
    personId: 'p1',
  })
  return { overview, save: saveTargets({ targets, personId: 'p1' }) }
}

describe('saveTargets', () => {
  it('starts from the default targets, then uses the saved ones', async () => {
    const { overview, save } = setup()
    expect((await overview('2026-12-01')).usesDefaultTargets).toBe(true)
    await save({ calories: 2000, proteinG: 150, carbsG: 200, fatG: 60 })
    expect(await overview('2026-12-01')).toEqual({
      targets: { calories: 2000, proteinG: 150, carbsG: 200, fatG: 60 },
      usesDefaultTargets: false,
      entries: [],
      burns: [],
      marks: [],
    })
  })

  it('refuses a calorie target too low to eat on', async () => {
    expect(await setup().save({ calories: 500, proteinG: 0, carbsG: 0, fatG: 0 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})
