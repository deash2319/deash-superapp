import { act, render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { HubScreenSync } from './hub-screen-sync.component'

const router = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))

let desktop: ReturnType<typeof stubDesktopWindow>
const comeBack = () => act(() => void document.dispatchEvent(new Event('visibilitychange')))

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-28T15:00:00') })
  localStorage.clear()
  router.refresh.mockClear()
  desktop = stubDesktopWindow()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('HubScreenSync', () => {
  it('leaves a page drawn for this screen alone', () => {
    render(<HubScreenSync screen="laptop" isCustom />)
    expect(router.refresh).not.toHaveBeenCalled()
    expect(document.documentElement).toHaveAttribute('data-hub-home', 'custom')
  })

  it('leaves a page drawn for a phone alone while it starts up', () => {
    desktop.resize(false)
    const page = <HubScreenSync screen="phone" isCustom={false} />
    const container = document.createElement('div')
    container.innerHTML = renderToString(page)
    document.cookie = 'hub-screen=phone'
    render(page, { container, hydrate: true })
    expect(router.refresh).not.toHaveBeenCalled()
    expect(document.cookie).toContain('hub-screen=phone')
  })

  it('asks for the other screen’s widgets when the window crosses the line', () => {
    render(<HubScreenSync screen="laptop" isCustom={false} />)
    act(() => desktop.resize(false))
    expect(document.cookie).toContain('hub-screen=phone')
    expect(router.refresh).toHaveBeenCalledOnce()
  })

  it('reads the page again on coming back after a while, not at once', () => {
    render(<HubScreenSync screen="laptop" isCustom={false} />)
    comeBack()
    expect(router.refresh).not.toHaveBeenCalled()
    vi.setSystemTime(new Date('2026-12-28T15:05:00'))
    comeBack()
    expect(router.refresh).toHaveBeenCalledOnce()
  })

  it('reads it again on a new day', () => {
    render(<HubScreenSync screen="laptop" isCustom={false} />)
    act(() => vi.setSystemTime(new Date('2026-12-29T00:00:30')))
    act(() => void vi.advanceTimersByTime(61_000))
    expect(router.refresh).toHaveBeenCalled()
  })
})
