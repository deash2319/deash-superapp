import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Result } from '@/lib/result'
import type { ThemeChoice, ThemeError } from './theme.entity'
import { useThemeChoice, type ThemeServer } from './use-theme-choice.hook'

const server = (saved: ThemeChoice | null = null, saveOk = true): ThemeServer => ({
  load: vi.fn(async () => ({ ok: true as const, value: saved })),
  save: vi.fn(async () =>
    saveOk
      ? { ok: true as const, value: null }
      : { ok: false as const, error: 'signed-out' as const },
  ),
})

const attribute = () => document.documentElement.getAttribute('data-theme')

afterEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

describe('useThemeChoice', () => {
  it("starts from this phone's copy and applies it to the page", async () => {
    localStorage.setItem('theme:aligner', 'light')
    const { result } = renderHook(() => useThemeChoice({ slug: 'aligner', server: server() }))
    expect(result.current.choice).toBe('light')
    expect(attribute()).toBe('light')
  })

  it('follows the phone when nothing was picked', () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    const { result } = renderHook(() => useThemeChoice({ slug: 'aligner', server: server() }))
    expect(result.current.choice).toBe('system')
    expect(attribute()).toBeNull()
  })

  it('takes the choice saved on another device', async () => {
    const { result } = renderHook(() => useThemeChoice({ slug: 'aligner', server: server('dark') }))
    await waitFor(() => expect(result.current.choice).toBe('dark'))
    expect(attribute()).toBe('dark')
    expect(localStorage.getItem('theme:aligner')).toBe('dark')
  })

  it('switches at once and saves the pick', async () => {
    const fake = server()
    const { result } = renderHook(() => useThemeChoice({ slug: 'aligner', server: fake }))
    await act(() => result.current.choose('dark'))
    expect(result.current.choice).toBe('dark')
    expect(attribute()).toBe('dark')
    expect(fake.save).toHaveBeenCalledWith('aligner', 'dark')
    expect(result.current.error).toBeNull()
  })

  it('keeps a fresh pick over a slower server answer', async () => {
    let answer: (value: Result<ThemeChoice | null, ThemeError>) => void = () => undefined
    const slow: ThemeServer = {
      load: vi.fn(
        () => new Promise<Result<ThemeChoice | null, ThemeError>>((resolve) => (answer = resolve)),
      ),
      save: vi.fn(async () => ({ ok: true as const, value: null })),
    }
    const { result } = renderHook(() => useThemeChoice({ slug: 'aligner', server: slow }))
    await act(() => result.current.choose('light'))
    await act(async () => answer({ ok: true, value: 'dark' }))
    expect(result.current.choice).toBe('light')
  })

  it('says so when saving fails, but keeps the switch on this phone', async () => {
    const { result } = renderHook(() =>
      useThemeChoice({ slug: 'aligner', server: server(null, false) }),
    )
    await act(() => result.current.choose('light'))
    expect(result.current.choice).toBe('light')
    expect(result.current.error).toMatch(/didn't work/)
  })

  it('keeps each app separate', () => {
    localStorage.setItem('theme:money', 'dark')
    const { result } = renderHook(() => useThemeChoice({ slug: 'aligner', server: server() }))
    expect(result.current.choice).toBe('system')
  })
  it('does not ask the server when an initial choice is given', async () => {
    const fake = server('light')
    const { result } = renderHook(() =>
      useThemeChoice({ slug: 'aligner', server: fake, initial: 'dark' }),
    )
    await waitFor(() => expect(result.current.choice).toBe('dark'))
    expect(attribute()).toBe('dark')
    expect(localStorage.getItem('theme:aligner')).toBe('dark')
    expect(fake.load).not.toHaveBeenCalled()
  })

  it("keeps this phone's copy when the server is known to have no choice saved", async () => {
    localStorage.setItem('theme:aligner', 'light')
    const fake = server()
    const { result } = renderHook(() =>
      useThemeChoice({ slug: 'aligner', server: fake, initial: null }),
    )
    expect(result.current.choice).toBe('light')
    expect(fake.load).not.toHaveBeenCalled()
  })
})
