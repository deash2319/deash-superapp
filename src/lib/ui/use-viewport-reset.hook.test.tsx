import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useViewportReset } from './use-viewport-reset.hook'

const scrollTo = vi.fn()
let view: EventTarget & { offsetTop: number; height: number; scale: number }

beforeEach(() => {
  vi.useFakeTimers()
  view = Object.assign(new EventTarget(), { offsetTop: 0, height: 800, scale: 1 })
  vi.stubGlobal('visualViewport', view)
  vi.stubGlobal('innerHeight', 800)
  vi.stubGlobal('scrollY', 120)
  vi.stubGlobal('scrollTo', scrollTo)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  scrollTo.mockClear()
  document.body.replaceChildren()
})

const closeKeyboard = () => {
  document.dispatchEvent(new Event('focusout'))
  vi.advanceTimersByTime(300)
}

it('nudges the page and puts it back when the window stays moved', () => {
  renderHook(useViewportReset)
  view.offsetTop = 60
  closeKeyboard()
  expect(scrollTo.mock.calls).toEqual([
    [0, 119],
    [0, 120],
  ])
})

it('does so when the window stays short, also at the top of the page', () => {
  vi.stubGlobal('scrollY', 0)
  renderHook(useViewportReset)
  view.height = 740
  closeKeyboard()
  expect(scrollTo.mock.calls).toEqual([
    [0, 1],
    [0, 0],
  ])
})

it('leaves a healthy window and a pinched page alone', () => {
  renderHook(useViewportReset)
  closeKeyboard()
  Object.assign(view, { scale: 2, height: 400, offsetTop: 90 })
  closeKeyboard()
  expect(scrollTo).not.toHaveBeenCalled()
})

it('waits while something is being typed', () => {
  renderHook(useViewportReset)
  const field = document.body.appendChild(document.createElement('input'))
  field.focus()
  view.height = 450
  view.dispatchEvent(new Event('resize'))
  vi.advanceTimersByTime(300)
  expect(scrollTo).not.toHaveBeenCalled()
})

it('tries once, and again only after more typing', () => {
  renderHook(useViewportReset)
  view.offsetTop = 60
  closeKeyboard()
  view.dispatchEvent(new Event('scroll'))
  vi.advanceTimersByTime(300)
  expect(scrollTo).toHaveBeenCalledTimes(2)
  closeKeyboard()
  expect(scrollTo).toHaveBeenCalledTimes(4)
})

it('stops when the screen goes, and does nothing without a visual viewport', () => {
  const { unmount } = renderHook(useViewportReset)
  view.offsetTop = 60
  unmount()
  closeKeyboard()
  vi.stubGlobal('visualViewport', null)
  renderHook(useViewportReset)
  closeKeyboard()
  expect(scrollTo).not.toHaveBeenCalled()
})
