import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCalendarNow } from './use-calendar-now.hook'

describe('useCalendarNow', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 7, 10, 23, 59, 30))
  })
  afterEach(() => vi.useRealTimers())

  it('starts at the current time and moves on every minute, so Today rolls over at midnight', () => {
    const { result } = renderHook(() => useCalendarNow())
    expect(result.current.getDate()).toBe(10)

    act(() => vi.advanceTimersByTime(60_000))
    expect(result.current.getDate()).toBe(11)
  })

  it('stops the timer when the screen goes away', () => {
    const { unmount } = renderHook(() => useCalendarNow())
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
