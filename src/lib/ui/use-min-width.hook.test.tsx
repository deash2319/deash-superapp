import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../test/desktop-window'
import { useMinWidth } from './use-min-width.hook'

afterEach(() => vi.unstubAllGlobals())

it('counts as narrow where the browser cannot tell', () => {
  vi.stubGlobal('matchMedia', undefined)
  expect(renderHook(() => useMinWidth(1240)).result.current).toBe(false)
})

it('asks for the width it was given, and follows the window', () => {
  const window = stubDesktopWindow()
  const ask = vi.spyOn(globalThis, 'matchMedia')
  const { result } = renderHook(() => useMinWidth(1240))
  expect(ask).toHaveBeenCalledWith('(min-width: 1240px)')
  expect(result.current).toBe(true)
  act(() => window.resize(false))
  expect(result.current).toBe(false)
})
