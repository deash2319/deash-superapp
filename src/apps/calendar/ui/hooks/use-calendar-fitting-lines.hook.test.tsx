import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useCalendarFittingLines } from './use-calendar-fitting-lines.hook'

afterEach(() => vi.unstubAllGlobals())

const FIT = { rows: 5, headPx: 30, linePx: 20, min: 2 }

/** A grid of some height, and a way to resize it. */
const stubGrid = () => {
  let measure: () => void = () => undefined
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        measure = callback
      }
      observe = () => undefined
      disconnect = () => undefined
    },
  )
  const grid = document.createElement('div')
  const setHeight = (height: number) => {
    Object.defineProperty(grid, 'clientHeight', { value: height, configurable: true })
    measure()
  }
  return { grid, setHeight }
}

it('fits as many lines as the grid has room for, and never fewer than the least', () => {
  const { grid, setHeight } = stubGrid()
  const { result } = renderHook(() => useCalendarFittingLines(FIT))
  act(() => result.current.ref(grid))
  act(() => setHeight(600))
  expect(result.current.lines).toBe(4)
  act(() => setHeight(900))
  expect(result.current.lines).toBe(7)
  act(() => setHeight(200))
  expect(result.current.lines).toBe(2)
})

it('starts with a usual number where nothing can be measured', () => {
  expect(renderHook(() => useCalendarFittingLines(FIT)).result.current.lines).toBe(4)
})
