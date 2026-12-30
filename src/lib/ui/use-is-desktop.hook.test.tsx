import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../test/desktop-window'
import { useIsDesktop } from './use-is-desktop.hook'

afterEach(() => vi.unstubAllGlobals())

it('counts as a phone where the browser cannot tell', () => {
  vi.stubGlobal('matchMedia', undefined)
  expect(renderHook(() => useIsDesktop()).result.current).toBe(false)
})

it('is a desktop from 1024 px, and follows the window when it is resized', () => {
  const window = stubDesktopWindow()
  const { result } = renderHook(() => useIsDesktop())
  expect(result.current).toBe(true)

  act(() => window.resize(false))
  expect(result.current).toBe(false)
})
