import { describe, expect, it } from 'vitest'
import type { ThemeChoice } from './theme.entity'
import { createMemoryThemeRepository } from './theme-preference.memory-repository'
import { saveThemeChoice } from './theme-save-choice.use-case'

describe('saveThemeChoice', () => {
  it('keeps the choice for the app', async () => {
    const { prefs } = createMemoryThemeRepository({ userId: 'u1' })
    expect(await saveThemeChoice({ prefs })('aligner', 'dark')).toEqual({ ok: true, value: null })
    expect(await prefs.find('aligner')).toBe('dark')
  })

  it('refuses an unknown choice', async () => {
    const { prefs, all } = createMemoryThemeRepository({ userId: 'u1' })
    const result = await saveThemeChoice({ prefs })('aligner', 'blue' as ThemeChoice)
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
    expect(all()).toEqual([])
  })

  it('refuses a slug that is not an app slug', async () => {
    const { prefs } = createMemoryThemeRepository({ userId: 'u1' })
    expect(await saveThemeChoice({ prefs })('Aligner', 'dark')).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})
