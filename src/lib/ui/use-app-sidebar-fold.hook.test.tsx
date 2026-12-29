import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { APP_RAIL_TABS_KEY, APP_SIDEBAR_KEY, useAppSidebarFold } from './use-app-sidebar-fold.hook'

type Listener = () => void

// Only the width query answers; it matches when the window is at least 1280 px wide.
const window1280 = (isWide: boolean) => {
  const listeners = new Set<Listener>()
  const list = {
    matches: isWide,
    addEventListener: (_: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_: string, listener: Listener) => listeners.delete(listener),
  }
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => list),
  )
  return {
    resize: (next: boolean) => {
      list.matches = next
      listeners.forEach((listener) => listener())
    },
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('useAppSidebarFold', () => {
  it('starts open from 1280 px and folded below, with nothing saved', () => {
    window1280(true)
    expect(renderHook(() => useAppSidebarFold()).result.current.fold).toBe('open')

    window1280(false)
    expect(renderHook(() => useAppSidebarFold()).result.current.fold).toBe('folded')
  })

  it('follows the window until a choice is made', () => {
    const media = window1280(true)
    const { result } = renderHook(() => useAppSidebarFold())

    act(() => media.resize(false))
    expect(result.current.fold).toBe('folded')
  })

  it('saves the choice and starts with it next time, whatever the width', () => {
    window1280(true)
    const { result } = renderHook(() => useAppSidebarFold())

    act(() => result.current.toggle())
    expect(result.current.fold).toBe('folded')
    expect(localStorage.getItem(APP_SIDEBAR_KEY)).toBe('folded')

    window1280(false)
    localStorage.setItem(APP_SIDEBAR_KEY, 'open')
    expect(renderHook(() => useAppSidebarFold()).result.current.fold).toBe('open')
  })

  it('keeps the pages beside the slim rail apart from the sidebar', () => {
    window1280(true)
    const { result } = renderHook(() => useAppSidebarFold(APP_RAIL_TABS_KEY))
    act(() => result.current.toggle())
    expect(localStorage.getItem(APP_RAIL_TABS_KEY)).toBe('folded')
    expect(renderHook(() => useAppSidebarFold()).result.current.fold).toBe('open')
  })

  it('still folds and opens when storage is blocked', () => {
    window1280(true)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { result } = renderHook(() => useAppSidebarFold())
    expect(result.current.fold).toBe('open')

    act(() => result.current.toggle())
    expect(result.current.fold).toBe('folded')
    act(() => result.current.toggle())
    expect(result.current.fold).toBe('open')
  })

  it('ignores a saved value it does not know', () => {
    window1280(false)
    localStorage.setItem(APP_SIDEBAR_KEY, 'sideways')
    expect(renderHook(() => useAppSidebarFold()).result.current.fold).toBe('folded')
  })
})
