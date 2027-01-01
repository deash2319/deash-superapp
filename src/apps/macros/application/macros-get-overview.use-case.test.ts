import { describe, expect, it, vi } from 'vitest'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import { createMemoryBurnRepository } from './macros-burn.memory-repository'
import { DEFAULT_TARGETS } from '../domain/macros.constants'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import { createMemoryDayMarkRepository } from './macros-day-mark.memory-repository'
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
  eatenPercent: null,
  nutrition: { calories: 500, proteinG: 20, carbsG: 60, fatG: 15 },
  estimateSource: 'manual',
  aiConfidence: null,
  note: null,
  photoPath: null,
  photoUrl: null,
})

describe('getOverview', () => {
  it("reads only this person's foods since the given day, with default targets", async () => {
    const run = getOverview({
      photos: createMemoryPhotoBucket(),
      burns: createMemoryBurnRepository(),
      marks: createMemoryDayMarkRepository(),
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

  it('gives each meal photo an address, signing them all at once', async () => {
    const photos = createMemoryPhotoBucket()
    await photos.save('2026/a.jpg', { mimeType: 'image/jpeg', base64: 'YQ==' })
    const urlsFor = vi.spyOn(photos, 'urlsFor')
    const run = getOverview({
      photos,
      burns: createMemoryBurnRepository(),
      marks: createMemoryDayMarkRepository(),
      entries: createMemoryFoodEntryRepository([
        { ...entry('a', 'p1', '2026-12-12'), photoPath: '2026/a.jpg' },
        { ...entry('b', 'p1', '2026-12-12'), photoPath: '2026/b.jpg' },
        entry('c', 'p1', '2026-12-12'),
      ]),
      targets: createMemoryTargetRepository(),
      personId: 'p1',
    })
    const { entries } = await run('2026-12-01')
    const urlOf = (id: string) => entries.find((e) => e.id === id)?.photoUrl
    expect(urlOf('a')).toBe('data:image/jpeg;base64,YQ==')
    expect(urlOf('b')).toBeNull()
    expect(urlOf('c')).toBeNull()
    expect(urlsFor).toHaveBeenCalledOnce()
  })

  it("reads the person's burns from a day before, as the server's midnight may come first", async () => {
    const burn = (id: string, personId: string, burnedAt: Date) => ({
      id,
      personId,
      appSlug: 'fitness',
      burnedAt,
      kcal: 300,
    })
    const run = getOverview({
      photos: createMemoryPhotoBucket(),
      burns: createMemoryBurnRepository([
        burn('mine', 'p1', new Date(2026, 10, 30, 22)),
        burn('old', 'p1', new Date(2026, 10, 29, 12)),
        burn('partner', 'p2', new Date(2026, 11, 2)),
      ]),
      marks: createMemoryDayMarkRepository(),
      entries: createMemoryFoodEntryRepository(),
      targets: createMemoryTargetRepository(),
      personId: 'p1',
    })
    expect((await run('2026-12-01')).burns.map((b) => b.id)).toEqual(['mine'])
  })

  it('uses saved targets without the owner id', async () => {
    const run = getOverview({
      photos: createMemoryPhotoBucket(),
      burns: createMemoryBurnRepository(),
      marks: createMemoryDayMarkRepository(),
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

  it('brings what the person said about their days since then', async () => {
    const mark = { personId: 'p1', day: '2026-12-12', said: 'skipped', meal: 'lunch' } as const
    const run = getOverview({
      photos: createMemoryPhotoBucket(),
      burns: createMemoryBurnRepository(),
      entries: createMemoryFoodEntryRepository(),
      targets: createMemoryTargetRepository(),
      marks: createMemoryDayMarkRepository([mark, { ...mark, day: '2026-11-12' }]),
      personId: 'p1',
    })
    expect((await run('2026-12-01')).marks).toEqual([mark])
  })
})
