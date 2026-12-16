import { describe, expect, it } from 'vitest'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import type { FoodEntryDraft } from '../domain/macros-food-entry.entity'
import { createMemoryFoodEntryRepository } from './macros-food-entry.memory-repository'
import { saveFoodEntry } from './macros-save-food-entry.use-case'

const draft: FoodEntryDraft = {
  eatenOn: '2026-12-12',
  eatenAt: new Date(2026, 11, 12, 12, 30),
  meal: 'lunch',
  name: 'Chicken rice',
  eatenPercent: 100,
  nutrition: { calories: 610, proteinG: 28, carbsG: 75, fatG: 21 },
  estimateSource: 'ai',
  aiConfidence: 'medium',
  note: null,
}

const setup = () => {
  const entries = createMemoryFoodEntryRepository()
  const photos = createMemoryPhotoBucket()
  const run = saveFoodEntry({ entries, photos, newId: () => 'e1', personId: 'p1' })
  return { entries, photos, run }
}

const thumb = { mimeType: 'image/jpeg', base64: 'dGh1bWI=' } as const

describe('saveFoodEntry', () => {
  it('logs a food, then corrects it', async () => {
    const { entries, run } = setup()
    await run({ id: null, draft })
    await run({ id: 'e1', draft: { ...draft, eatenPercent: 60, meal: 'dinner' } })
    const saved = await entries.listForPerson('p1', '2026-12-01')
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ id: 'e1', personId: 'p1', eatenPercent: 60, meal: 'dinner' })
  })

  it("keeps a new meal photo in the year's folder, named after the entry", async () => {
    const { entries, photos, run } = setup()
    expect(await run({ id: null, draft, photo: thumb })).toMatchObject({
      ok: true,
      value: { photoPath: '2026/e1.jpg' },
    })
    expect((await entries.findById('e1'))?.photoPath).toBe('2026/e1.jpg')
    expect(await photos.urlsFor(['2026/e1.jpg'])).toEqual({
      '2026/e1.jpg': 'data:image/jpeg;base64,dGh1bWI=',
    })
  })

  it("keeps an edit's photo, or one shared from the gallery, when no new photo is sent", async () => {
    const { run } = setup()
    expect(
      await run({ id: null, draft: { ...draft, photoPath: '2026/older-meal.jpg' } }),
    ).toMatchObject({ value: { photoPath: '2026/older-meal.jpg' } })
  })

  it('gives a changed photo a new file, so the old one is never overwritten', async () => {
    const entries = createMemoryFoodEntryRepository()
    const photos = createMemoryPhotoBucket()
    const ids = ['entry', 'first-photo', 'second-photo']
    const run = saveFoodEntry({ entries, photos, newId: () => ids.shift() ?? 'x', personId: 'p1' })
    await run({ id: null, draft, photo: thumb })
    expect((await entries.findById('entry'))?.photoPath).toBe('2026/first-photo.jpg')
    await run({ id: 'entry', draft, photo: thumb })
    expect((await entries.findById('entry'))?.photoPath).toBe('2026/second-photo.jpg')
    expect(
      Object.keys(await photos.urlsFor(['2026/first-photo.jpg', '2026/second-photo.jpg'])),
    ).toHaveLength(2)
  })

  it('refuses a photo too big to be a thumbnail, or a path outside the folders', async () => {
    const { run } = setup()
    const big = { mimeType: 'image/jpeg', base64: 'x'.repeat(400_001) } as const
    expect(await run({ id: null, draft, photo: big })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await run({ id: null, draft: { ...draft, photoPath: '../x.jpg' } })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses a share eaten that the database would refuse', async () => {
    const { run } = setup()
    for (const eatenPercent of [0, 72, 120]) {
      expect(await run({ id: null, draft: { ...draft, eatenPercent } })).toEqual({
        ok: false,
        error: 'invalid-input',
      })
    }
  })

  it('refuses a food with no name', async () => {
    expect(await setup().run({ id: null, draft: { ...draft, name: '' } })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses to change a food that is not there', async () => {
    expect(await setup().run({ id: 'gone', draft })).toEqual({ ok: false, error: 'not-found' })
  })
})
