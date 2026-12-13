import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useRestTimer } from './use-fitness-rest-timer.hook'

describe('useRestTimer', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('counts down and stops at zero', () => {
    const { result } = renderHook(() => useRestTimer())
    act(() => result.current.start(90))
    expect(result.current).toMatchObject({ isRunning: true, remaining: 90 })
    act(() => vi.advanceTimersByTime(30_000))
    expect(result.current.remaining).toBe(60)
    act(() => vi.advanceTimersByTime(61_000))
    expect(result.current).toMatchObject({ isRunning: false, remaining: 0 })
  })

  it('adds time and can be skipped', () => {
    const { result } = renderHook(() => useRestTimer())
    act(() => result.current.start(60))
    act(() => result.current.addTime(30))
    act(() => vi.advanceTimersByTime(1_000))
    expect(result.current.remaining).toBe(89)
    act(() => result.current.stop())
    expect(result.current.isRunning).toBe(false)
  })
})
