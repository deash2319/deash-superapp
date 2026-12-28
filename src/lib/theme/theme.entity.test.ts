import { describe, expect, it } from 'vitest'
import {
  parseThemeChoice,
  themeAttribute,
  themeChoiceSchema,
  themeSlugForPath,
  themeSlugSchema,
  themeStorageKey,
} from './theme.entity'

describe('theme choice', () => {
  it('accepts system, light and dark only', () => {
    expect(themeChoiceSchema.options).toEqual(['system', 'light', 'dark'])
    expect(themeChoiceSchema.safeParse('blue').success).toBe(false)
  })

  it('reads anything unknown as following the phone', () => {
    expect(parseThemeChoice('dark')).toBe('dark')
    expect(parseThemeChoice('light')).toBe('light')
    expect(parseThemeChoice(null)).toBe('system')
    expect(parseThemeChoice('Dark')).toBe('system')
  })

  it('puts no attribute on the page when following the phone', () => {
    expect(themeAttribute('system')).toBeNull()
    expect(themeAttribute('light')).toBe('light')
    expect(themeAttribute('dark')).toBe('dark')
  })

  it('keeps one storage key per app', () => {
    expect(themeStorageKey('aligner')).toBe('theme:aligner')
  })

  it('takes slugs in the database form only', () => {
    expect(themeSlugSchema.safeParse('aligner').success).toBe(true)
    expect(themeSlugSchema.safeParse('shell').success).toBe(true)
    expect(themeSlugSchema.safeParse('Aligner').success).toBe(false)
    expect(themeSlugSchema.safeParse('').success).toBe(false)
  })

  it('finds the app a page belongs to', () => {
    const apps = ['aligner', 'money']
    expect(themeSlugForPath('/aligner', apps)).toBe('aligner')
    expect(themeSlugForPath('/aligner/settings', apps)).toBe('aligner')
    expect(themeSlugForPath('/', apps)).toBe('shell')
    expect(themeSlugForPath('/login', apps)).toBe('shell')
  })
})
