import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { useWeddingIsDesktop } from './use-wedding-is-desktop.hook'

afterEach(() => vi.unstubAllGlobals())

it('counts as a phone where the browser cannot tell', () => {
  vi.stubGlobal('matchMedia', undefined)
  expect(renderHook(() => useWeddingIsDesktop()).result.current).toBe(false)
})

it('is a desktop from 1024 px, and follows the window when it is resized', () => {
  const window = stubDesktopWindow()
  const { result } = renderHook(() => useWeddingIsDesktop())
  expect(result.current).toBe(true)

  act(() => window.resize(false))
  expect(result.current).toBe(false)
})
