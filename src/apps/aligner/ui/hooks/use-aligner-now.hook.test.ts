import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { freshNow, readNow, useAlignerNow } from './use-aligner-now.hook'

describe('useAlignerNow', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 12, 9, 0))
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('gives the current time as soon as a screen shows', () => {
    const { result } = renderHook(() => useAlignerNow())
    expect(result.current).toEqual(new Date(2026, 11, 12, 9, 0))
  })

  it('moves on every minute, so running totals keep going', () => {
    const { result } = renderHook(() => useAlignerNow())
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(result.current).toEqual(new Date(2026, 11, 12, 9, 1))
  })

  it('catches up when the app comes back from the background', () => {
    const { result } = renderHook(() => useAlignerNow())
    // The phone slept: time passed and the timer never ran.
    vi.setSystemTime(new Date(2026, 11, 12, 13, 0))
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(result.current).toEqual(new Date(2026, 11, 12, 13, 0))
  })

  it('gives the time right now for saving, and the screens follow', () => {
    const { result } = renderHook(() => useAlignerNow())
    vi.setSystemTime(new Date(2026, 11, 12, 9, 0, 40))
    expect(readNow()).toEqual(new Date(2026, 11, 12, 9, 0))
    let saved: Date | undefined
    act(() => {
      saved = freshNow()
    })
    expect(saved).toEqual(new Date(2026, 11, 12, 9, 0, 40))
    expect(result.current).toEqual(saved)
  })

  it('stops the clock once no screen is using it', () => {
    const { unmount } = renderHook(() => useAlignerNow())
    expect(vi.getTimerCount()).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('reads the same time outside rendering', () => {
    renderHook(() => useAlignerNow())
    expect(readNow()).toEqual(new Date(2026, 11, 12, 9, 0))
  })
})
