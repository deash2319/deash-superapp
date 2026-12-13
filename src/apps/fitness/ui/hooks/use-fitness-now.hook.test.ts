import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useNow } from './use-fitness-now.hook'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 12, 18))
})
afterEach(() => vi.useRealTimers())

it('moves on with the clock', () => {
  const { result } = renderHook(() => useNow(1000))
  expect(result.current).toEqual(new Date(2026, 11, 12, 18))
  act(() => vi.advanceTimersByTime(1000))
  expect(result.current).toEqual(new Date(2026, 11, 12, 18, 0, 1))
})
