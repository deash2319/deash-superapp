import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MONTH_VIEW_KEY, useMonthView } from './use-money-month-view.hook'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

it('starts by day, and comes back to the view used last on this phone', () => {
  const first = renderHook(() => useMonthView())
  expect(first.result.current.view).toBe('day')
  act(() => first.result.current.setView('bubbles'))
  expect(first.result.current.view).toBe('bubbles')
  expect(renderHook(() => useMonthView()).result.current.view).toBe('bubbles')
})

it('starts by day when what was kept makes no sense', () => {
  localStorage.setItem(MONTH_VIEW_KEY, 'by-moon')
  expect(renderHook(() => useMonthView()).result.current.view).toBe('day')
})

it('still changes when storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  const { result } = renderHook(() => useMonthView())
  act(() => result.current.setView('category'))
  expect(result.current.view).toBe('category')
})
