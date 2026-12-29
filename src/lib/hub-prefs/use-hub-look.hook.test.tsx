import { act, render, renderHook, waitFor } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../test/desktop-window'
import { HUB_LOOK_KEY, storeLook } from './hub-look-browser'
import { DEFAULT_LOOK, type HubLook } from './hub-prefs.entity'
import {
  resetHubLook,
  useChooseHubLook,
  useHubLook,
  useIsLaptop,
  useKeepHubLook,
  useShownScreen,
  type SaveHubLook,
} from './use-hub-look.hook'

const glass: HubLook = { ...DEFAULT_LOOK, laptopStyle: 'glass' }
const styleShown = () => document.documentElement.getAttribute('data-hub-style')

let desktop: ReturnType<typeof stubDesktopWindow>

beforeEach(() => {
  localStorage.clear()
  resetHubLook()
  desktop = stubDesktopWindow()
})
afterEach(() => vi.unstubAllGlobals())

describe('useIsLaptop', () => {
  it('follows the window, and counts as a laptop where nobody can tell', () => {
    const { result } = renderHook(() => useIsLaptop())
    expect(result.current).toBe(true)
    act(() => desktop.resize(false))
    expect(result.current).toBe(false)
    vi.stubGlobal('matchMedia', undefined)
    expect(renderHook(() => useIsLaptop()).result.current).toBe(true)
  })
})

describe('useShownScreen', () => {
  it('names the screen, and nothing where there is no window yet', () => {
    const Name = () => <p>{useShownScreen() ?? 'not known'}</p>
    expect(renderToString(<Name />)).toContain('not known')
    const { result } = renderHook(() => useShownScreen())
    expect(result.current).toBe('laptop')
    act(() => desktop.resize(false))
    expect(result.current).toBe('phone')
  })
})

describe('useKeepHubLook', () => {
  it('takes over the saved look when it differs from this browser’s', () => {
    const { result } = renderHook(() => {
      useKeepHubLook(glass)
      return useHubLook()
    })
    expect(result.current).toEqual(glass)
    expect(styleShown()).toBe('glass')
    expect(localStorage.getItem(HUB_LOOK_KEY)).toContain('glass')
    // The phone's own style takes over when the window gets narrow.
    act(() => desktop.resize(false))
    expect(styleShown()).toBe('classic')
  })

  it('never puts the laptop’s style on a phone while the page starts up', () => {
    storeLook(localStorage, glass)
    desktop.resize(false)
    const setAttribute = vi.spyOn(document.documentElement, 'setAttribute')
    const Keeper = () => {
      useKeepHubLook(null)
      return null
    }
    const container = document.createElement('div')
    container.innerHTML = renderToString(<Keeper />)
    render(<Keeper />, { container, hydrate: true })
    expect(setAttribute).toHaveBeenCalledWith('data-hub-style', 'classic')
    expect(setAttribute).not.toHaveBeenCalledWith('data-hub-style', 'glass')
    setAttribute.mockRestore()
  })

  it('keeps this browser’s copy when the server could not say', () => {
    storeLook(localStorage, glass)
    const { result } = renderHook(() => {
      useKeepHubLook(null)
      return useHubLook()
    })
    expect(result.current).toEqual(glass)
  })
})

describe('useChooseHubLook', () => {
  const setup = (save: SaveHubLook) =>
    renderHook(() => ({ look: useHubLook(), ...useChooseHubLook(save) }))

  it('changes the page at once and saves only what changed', async () => {
    const save = vi.fn<SaveHubLook>().mockResolvedValue({ ok: true, value: null })
    const { result } = setup(save)
    await act(() => result.current.choose({ laptopStyle: 'glass' }))
    expect(result.current.look.laptopStyle).toBe('glass')
    expect(styleShown()).toBe('glass')
    expect(save).toHaveBeenCalledWith({ laptopStyle: 'glass' })
    expect(result.current.hasFailed).toBe(false)
  })

  it('says so when saving failed, and keeps the choice here', async () => {
    const { result } = setup(vi.fn<SaveHubLook>().mockRejectedValue(new Error('offline')))
    await act(() => result.current.choose({ effect: 'rain' }))
    await waitFor(() => expect(result.current.hasFailed).toBe(true))
    expect(result.current.look.effect).toBe('rain')
  })
})
