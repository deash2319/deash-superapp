import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadThemeChoice, saveThemeChoice } from './theme.actions'

const app = vi.hoisted(() => ({
  load: vi.fn(async () => ({ ok: true, value: 'dark' })),
  save: vi.fn(async () => ({ ok: true, value: null })),
}))
const queries = vi.hoisted(() => ({
  getSignedInTheme: vi.fn<() => Promise<typeof app | null>>(async () => app),
}))
vi.mock('./theme.queries', () => queries)

beforeEach(() => vi.clearAllMocks())

describe('theme actions', () => {
  it('loads the choice as the signed-in person', async () => {
    expect(await loadThemeChoice('aligner')).toEqual({ ok: true, value: 'dark' })
    expect(app.load).toHaveBeenCalledWith('aligner')
  })

  it('loads nothing for someone signed out', async () => {
    queries.getSignedInTheme.mockResolvedValueOnce(null)
    expect(await loadThemeChoice('shell')).toEqual({ ok: true, value: null })
  })

  it('saves a checked choice as the signed-in person', async () => {
    expect(await saveThemeChoice('aligner', 'light')).toEqual({ ok: true, value: null })
    expect(app.save).toHaveBeenCalledWith('aligner', 'light')
  })

  it('says when someone signed out tries to save', async () => {
    queries.getSignedInTheme.mockResolvedValueOnce(null)
    expect(await saveThemeChoice('aligner', 'light')).toEqual({ ok: false, error: 'signed-out' })
  })

  it('turns away bad input before looking up who is signed in', async () => {
    expect(await loadThemeChoice('../etc')).toEqual({ ok: false, error: 'invalid-input' })
    expect(await saveThemeChoice('aligner', 'blue')).toEqual({ ok: false, error: 'invalid-input' })
    expect(await saveThemeChoice(42, 'dark')).toEqual({ ok: false, error: 'invalid-input' })
    expect(queries.getSignedInTheme).not.toHaveBeenCalled()
  })
})
