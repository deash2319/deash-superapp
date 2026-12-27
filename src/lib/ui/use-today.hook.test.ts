import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useToday } from './use-today.hook'

const night = new Date(2026, 11, 31, 23, 58)
const nextMorning = new Date(2027, 0, 1, 8)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(night)
})
afterEach(() => vi.useRealTimers())

const showApp = () => act(() => document.dispatchEvent(new Event('visibilitychange')))

it('keeps the same date through the day, then moves on after midnight', () => {
  const { result } = renderHook(() => useToday())
  const first = result.current
  act(() => vi.advanceTimersByTime(60_000))
  expect(result.current).toBe(first)
  act(() => vi.advanceTimersByTime(2 * 60_000))
  expect(result.current.toDateString()).toBe(nextMorning.toDateString())
})

it('catches up when the app is shown again after a night in the background', () => {
  const { result } = renderHook(() => useToday(night))
  vi.setSystemTime(nextMorning)
  showApp()
  expect(result.current).toEqual(nextMorning)
})

it('stays on a fixed day', () => {
  const { result } = renderHook(() => useToday(night, true))
  vi.setSystemTime(nextMorning)
  showApp()
  expect(result.current).toBe(night)
})
