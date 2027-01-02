import { describe, expect, it } from 'vitest'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import { createMemoryBurnRepository } from '../application/macros-burn.memory-repository'
import { createMemoryDayMarkRepository } from '../application/macros-day-mark.memory-repository'
import { createMemoryFoodEntryRepository } from '../application/macros-food-entry.memory-repository'
import { createMemoryTargetRepository } from '../application/macros-target.memory-repository'
import { DEFAULT_TARGETS } from '../domain/macros.constants'
import {
  createMacrosContainer,
  createMockMacrosContainer,
  createSupabaseMacrosContainer,
} from './macros.container'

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
      {
        entries: createMemoryFoodEntryRepository(),
        targets: createMemoryTargetRepository(),
        photos: createMemoryPhotoBucket(),
        burns: createMemoryBurnRepository(),
        marks: createMemoryDayMarkRepository(),
      },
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
        eatenPercent: null,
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

  it('wires marking a meal skipped, which is no food', async () => {
    const app = build()
    await app.markDay({ day: '2026-12-12', meal: 'lunch', said: 'skipped' })
    const { marks, entries } = await app.getOverview('2026-12-12')
    expect(marks).toEqual([{ personId: 'p1', day: '2026-12-12', meal: 'lunch', said: 'skipped' }])
    expect(entries).toEqual([])
  })

  it('wires saving targets', async () => {
    const app = build()
    await app.saveTargets({ calories: 1900, proteinG: 140, carbsG: 200, fatG: 60 })
    const overview = await app.getOverview('2026-12-12')
    expect(overview.usesDefaultTargets).toBe(false)
    expect(overview.targets.calories).toBe(1900)
  })
})

describe('createSupabaseMacrosContainer', () => {
  it("reads the signed-in person's own foods, targets and gym burns", async () => {
    const tables: string[] = []
    const filters: unknown[][] = []
    const query: Record<string, unknown> = {}
    for (const method of ['select', 'eq', 'gte', 'order', 'range', 'maybeSingle']) {
      query[method] = (...args: unknown[]) => {
        if (method === 'eq') filters.push(args)
        return query
      }
    }
    query.then = (resolve: (reply: object) => unknown) => resolve({ data: null, error: null })
    const client = {
      schema: (schema: string) => ({
        from: (table: string) => {
          tables.push(`${schema}.${table}`)
          return query
        },
      }),
    } as unknown as Parameters<typeof createSupabaseMacrosContainer>[0]['client']

    const app = createSupabaseMacrosContainer({ client, householdId: 'h1', userId: 'u1' })
    const overview = await app.getOverview('2026-12-01')
    expect(overview).toMatchObject({ entries: [], usesDefaultTargets: true })
    expect(tables.toSorted()).toEqual([
      'core.activity_burns',
      'macros.day_marks',
      'macros.food_entries',
      'macros.targets',
    ])
    expect(filters).toContainEqual(['person_id', 'u1'])
    expect(filters).toContainEqual(['household_id', 'h1'])
  })
})
