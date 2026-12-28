import { describe, expect, it } from 'vitest'
import { createMemoryThemeRepository } from './theme-preference.memory-repository'

describe('memory theme repository', () => {
  it("finds only the person's own live choice", async () => {
    const { prefs } = createMemoryThemeRepository({
      userId: 'u1',
      seed: [
        { userId: 'u2', appSlug: 'aligner', theme: 'dark', isDeleted: false },
        { userId: 'u1', appSlug: 'aligner', theme: 'dark', isDeleted: true },
      ],
    })
    expect(await prefs.find('aligner')).toBeNull()
  })

  it('adds a row, then replaces its choice', async () => {
    const { prefs, all } = createMemoryThemeRepository({ userId: 'u1' })
    await prefs.save('aligner', 'light')
    await prefs.save('aligner', 'dark')
    expect(await prefs.find('aligner')).toBe('dark')
    expect(all()).toEqual([{ userId: 'u1', appSlug: 'aligner', theme: 'dark', isDeleted: false }])
  })

  it("leaves the other person's choice alone", async () => {
    const { prefs, all } = createMemoryThemeRepository({
      userId: 'u1',
      seed: [{ userId: 'u2', appSlug: 'aligner', theme: 'dark', isDeleted: false }],
    })
    await prefs.save('aligner', 'light')
    expect(all().find((row) => row.userId === 'u2')?.theme).toBe('dark')
  })
})
