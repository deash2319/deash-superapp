import { describe, expect, it } from 'vitest'
import { DEFAULT_HUB_PREFS, DEFAULT_LOOK } from './hub-prefs.entity'
import { createMemoryHubPrefsRepository } from './hub-prefs.memory-repository'

const row = (userId: string, isDeleted = false) => ({
  ...DEFAULT_HUB_PREFS,
  look: { ...DEFAULT_LOOK, laptopStyle: 'glass' as const },
  userId,
  isDeleted,
})

describe('memory hub prefs repository', () => {
  it("sees only the person's own live row", async () => {
    const mine = createMemoryHubPrefsRepository({ userId: 'u1', seed: [row('u1')] })
    expect((await mine.prefs.find())?.look.laptopStyle).toBe('glass')
    const theirs = createMemoryHubPrefsRepository({ userId: 'u1', seed: [row('u2')] })
    expect(await theirs.prefs.find()).toBeNull()
    const deleted = createMemoryHubPrefsRepository({ userId: 'u1', seed: [row('u1', true)] })
    expect(await deleted.prefs.find()).toBeNull()
  })

  it('adds a row on the first save, then changes only what is given', async () => {
    const { prefs, all } = createMemoryHubPrefsRepository({ userId: 'u1' })
    await prefs.saveLook({ laptopStyle: 'glass' })
    await prefs.saveLook({ effect: 'rain' })
    expect(all()).toHaveLength(1)
    expect((await prefs.find())?.look).toEqual({
      ...DEFAULT_LOOK,
      laptopStyle: 'glass',
      effect: 'rain',
    })
  })
})
