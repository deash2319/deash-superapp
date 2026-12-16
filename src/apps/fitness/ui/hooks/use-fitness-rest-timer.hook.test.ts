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

  it('changes length while running, counted from the start, and can be skipped', () => {
    const { result } = renderHook(() => useRestTimer())
    act(() => result.current.start(60))
    act(() => vi.advanceTimersByTime(20_000))
    act(() => result.current.setLength(180))
    act(() => vi.advanceTimersByTime(1_000))
    expect(result.current).toMatchObject({ length: 180, remaining: 159 })
    expect(result.current.leftIf(120)).toBe(99)
    act(() => result.current.stop())
    expect(result.current.isRunning).toBe(false)
    expect(result.current.leftIf(120)).toBe(0)
  })

  it('ignores a length change with no rest running', () => {
    const { result } = renderHook(() => useRestTimer())
    act(() => result.current.setLength(120))
    expect(result.current.isRunning).toBe(false)
  })
})
