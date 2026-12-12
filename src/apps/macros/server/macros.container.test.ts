import { describe, expect, it } from 'vitest'
import { createMemoryFoodEntryRepository } from '../application/macros-food-entry.memory-repository'
import { createMemoryTargetRepository } from '../application/macros-target.memory-repository'
import { DEFAULT_TARGETS } from '../domain/macros.constants'
import { createMacrosContainer, createMockMacrosContainer } from './macros.container'

const NOW = new Date(2026, 11, 12, 20)

describe('createMockMacrosContainer', () => {
  it('starts from the sample meals and the default targets', async () => {
    const overview = await createMockMacrosContainer('sample', NOW).getOverview('2026-12-01')
    expect(overview.entries.length).toBeGreaterThan(0)
    expect(overview.usesDefaultTargets).toBe(true)
    expect(overview.targets).toMatchObject(DEFAULT_TARGETS)
  })

  it('can start with nothing logged', async () => {
    const overview = await createMockMacrosContainer('empty', NOW).getOverview('2026-12-01')
    expect(overview.entries).toEqual([])
  })
})

describe('createMacrosContainer', () => {
  const build = () =>
    createMacrosContainer(
      { entries: createMemoryFoodEntryRepository(), targets: createMemoryTargetRepository() },
      { personId: 'p1', newId: () => 'new-id' },
    )

  it('wires saving, deleting and restoring a food to the same person', async () => {
    const app = build()
    const saved = await app.saveFoodEntry({
      id: null,
      draft: {
        eatenOn: '2026-12-12',
        eatenAt: NOW,
        meal: 'dinner',
        name: 'Laksa',
        portion: null,
        nutrition: { calories: 600, proteinG: 25, carbsG: 60, fatG: 30 },
        estimateSource: 'manual',
        aiConfidence: null,
        note: null,
      },
    })
    expect(saved).toMatchObject({ ok: true, value: { id: 'new-id', personId: 'p1' } })

    expect(await app.deleteFoodEntry('new-id')).toEqual({ ok: true, value: undefined })
    expect((await app.getOverview('2026-12-12')).entries).toEqual([])
    await app.restoreFoodEntry('new-id')
    expect((await app.getOverview('2026-12-12')).entries).toHaveLength(1)
  })

  it('wires saving targets', async () => {
    const app = build()
    await app.saveTargets({ calories: 1900, proteinG: 140, carbsG: 200, fatG: 60 })
    const overview = await app.getOverview('2026-12-12')
    expect(overview.usesDefaultTargets).toBe(false)
    expect(overview.targets.calories).toBe(1900)
  })
})
