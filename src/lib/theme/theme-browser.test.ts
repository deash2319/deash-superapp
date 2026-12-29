import { afterEach, describe, expect, it } from 'vitest'
import { applyTheme, readStoredTheme, storeTheme, themeBootScript } from './theme-browser'

const memoryStorage = (seed: Record<string, string> = {}) => {
  const items = new Map(Object.entries(seed))
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  }
}

const brokenStorage = {
  getItem: () => {
    throw new Error('off')
  },
  setItem: () => {
    throw new Error('off')
  },
  removeItem: () => {
    throw new Error('off')
  },
}

afterEach(() => {
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-hub-style')
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

describe('this phone’s copy of the choice', () => {
  it('reads a stored choice, and follows the phone when there is none', () => {
    expect(readStoredTheme(memoryStorage({ 'theme:aligner': 'dark' }), 'aligner')).toBe('dark')
    expect(readStoredTheme(memoryStorage(), 'aligner')).toBe('system')
    expect(readStoredTheme(memoryStorage({ 'theme:aligner': 'pink' }), 'aligner')).toBe('system')
    expect(readStoredTheme(undefined, 'aligner')).toBe('system')
  })

  it('stores light or dark, and clears the copy for follow-the-phone', () => {
    const storage = memoryStorage()
    storeTheme(storage, 'aligner', 'light')
    expect(storage.items.get('theme:aligner')).toBe('light')
    storeTheme(storage, 'aligner', 'system')
    expect(storage.items.has('theme:aligner')).toBe(false)
  })

  it('keeps going when storage is switched off', () => {
    expect(readStoredTheme(brokenStorage, 'aligner')).toBe('system')
    expect(() => storeTheme(brokenStorage, 'aligner', 'dark')).not.toThrow()
  })
})

describe('applyTheme', () => {
  it('sets data-theme for light and dark and removes it to follow the phone', () => {
    const root = document.documentElement
    applyTheme(root, 'dark')
    expect(root.getAttribute('data-theme')).toBe('dark')
    applyTheme(root, 'light')
    expect(root.getAttribute('data-theme')).toBe('light')
    applyTheme(root, 'system')
    expect(root.hasAttribute('data-theme')).toBe(false)
  })
})

describe('themeBootScript', () => {
  const run = (path: string) => {
    window.history.replaceState(null, '', path)
    window.eval(themeBootScript(['aligner', 'money']))
    return document.documentElement.getAttribute('data-theme')
  }

  it('applies the saved choice of the app the address belongs to', () => {
    localStorage.setItem('theme:aligner', 'light')
    localStorage.setItem('theme:money', 'dark')
    expect(run('/aligner/settings')).toBe('light')
    expect(run('/money')).toBe('dark')
  })

  it('uses the hub’s choice outside the apps', () => {
    localStorage.setItem('theme:shell', 'dark')
    expect(run('/login')).toBe('dark')
  })

  it('uses the hub’s choice in every app while Glass is on', () => {
    localStorage.setItem('theme:shell', 'dark')
    localStorage.setItem('theme:aligner', 'light')
    document.documentElement.setAttribute('data-hub-style', 'glass')
    expect(run('/aligner')).toBe('dark')
  })

  it('leaves the page following the phone when nothing was picked', () => {
    localStorage.setItem('theme:aligner', 'nonsense')
    expect(run('/aligner')).toBeNull()
  })

  it('has no function keyword, in line with the house style', () => {
    expect(themeBootScript([])).not.toMatch(/\bfunction\b/)
  })
})
