import { describe, expect, it } from 'vitest'
import { createMemoryMoodRepository } from './mood.memory-repository'
import { chooseMood } from './mood-choose.use-case'

const TODAY = '2026-12-28'
const row = (userId: string, mood: 1 | 2 | 3 | 4 | 5, isDeleted = false) => ({
  userId,
  day: TODAY,
  mood,
  isDeleted,
})

describe('memory mood repository', () => {
  it('reads both people’s live faces for the day', async () => {
    const { moods } = createMemoryMoodRepository({
      userId: 'me',
      seed: [row('me', 4), row('them', 2), row('me', 1, true)],
    })
    expect(await moods.listOn(TODAY)).toEqual([
      { userId: 'me', mood: 4 },
      { userId: 'them', mood: 2 },
    ])
    expect(await moods.listOn('2026-12-27')).toEqual([])
  })
})

describe('chooseMood', () => {
  it('sets, changes and takes back your own face, keeping the old row', async () => {
    const { moods, all } = createMemoryMoodRepository({ userId: 'me', seed: [row('them', 2)] })
    const choose = chooseMood({ moods })
    await choose(TODAY, 5)
    await choose(TODAY, 3)
    expect(await moods.listOn(TODAY)).toContainEqual({ userId: 'me', mood: 3 })
    expect(all()).toHaveLength(2)
    expect(await choose(TODAY, null)).toEqual({ ok: true, value: null })
    expect(await moods.listOn(TODAY)).toEqual([{ userId: 'them', mood: 2 }])
    expect(all()).toHaveLength(2)
    await choose(TODAY, 1)
    expect(await moods.listOn(TODAY)).toContainEqual({ userId: 'me', mood: 1 })
  })

  it('refuses a face there is not', async () => {
    const { moods } = createMemoryMoodRepository({ userId: 'me' })
    expect(await chooseMood({ moods })(TODAY, 6 as never)).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})
