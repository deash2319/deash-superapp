import { act, renderHook } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { readToday, useMacrosToday } from './use-macros-now.hook'

beforeAll(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 12, 23, 59, 30))
})
afterAll(() => vi.useRealTimers())

it("reads today's date in the phone's time zone", () => {
  expect(readToday()).toBe('2026-12-12')
})

it('moves on to the next day at midnight while the app is open', () => {
  const { result, unmount } = renderHook(() => useMacrosToday())
  expect(result.current).toBe('2026-12-12')
  act(() => {
    vi.advanceTimersByTime(60_000)
  })
  expect(result.current).toBe('2026-12-13')
  expect(readToday()).toBe('2026-12-13')
  unmount()
})
