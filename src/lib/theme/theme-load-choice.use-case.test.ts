import { describe, expect, it } from 'vitest'
import { loadThemeChoice } from './theme-load-choice.use-case'
import { createMemoryThemeRepository } from './theme-preference.memory-repository'

describe('loadThemeChoice', () => {
  it('returns the saved choice', async () => {
    const { prefs } = createMemoryThemeRepository({
      userId: 'u1',
      seed: [{ userId: 'u1', appSlug: 'aligner', theme: 'light', isDeleted: false }],
    })
    expect(await loadThemeChoice({ prefs })('aligner')).toEqual({ ok: true, value: 'light' })
  })

  it('returns null when nothing was picked', async () => {
    const { prefs } = createMemoryThemeRepository({ userId: 'u1' })
    expect(await loadThemeChoice({ prefs })('aligner')).toEqual({ ok: true, value: null })
  })

  it('refuses a slug that is not an app slug', async () => {
    const { prefs } = createMemoryThemeRepository({ userId: 'u1' })
    expect(await loadThemeChoice({ prefs })('../x')).toEqual({ ok: false, error: 'invalid-input' })
  })
})
