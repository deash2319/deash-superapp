import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { usePrefersDark } from './use-prefers-dark.hook'

type Listener = () => void

const fakeMedia = (matches: boolean) => {
  const listeners = new Set<Listener>()
  const list = {
    matches,
    addEventListener: (_: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_: string, listener: Listener) => listeners.delete(listener),
  }
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => list),
  )
  return {
    flip: (next: boolean) => {
      list.matches = next
      listeners.forEach((listener) => listener())
    },
    listeners,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('usePrefersDark', () => {
  it('counts as light where the browser cannot tell', () => {
    vi.stubGlobal('matchMedia', undefined)
    const { result } = renderHook(() => usePrefersDark())
    expect(result.current).toBe(false)
  })

  it('reads the phone setting', () => {
    fakeMedia(true)
    const { result } = renderHook(() => usePrefersDark())
    expect(result.current).toBe(true)
  })

  it('follows the phone when it changes, and stops listening when gone', () => {
    const media = fakeMedia(false)
    const { result, unmount } = renderHook(() => usePrefersDark())
    act(() => media.flip(true))
    expect(result.current).toBe(true)
    unmount()
    expect(media.listeners.size).toBe(0)
  })
})
