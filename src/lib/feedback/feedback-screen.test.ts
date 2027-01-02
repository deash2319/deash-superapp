import { beforeEach, describe, expect, it } from 'vitest'
import { closestScreen, lastApp, lastScreen, rememberScreen } from './feedback-screen'

const screens = [
  { path: '/aligner', label: 'Today' },
  { path: '/aligner/photos', label: 'Photos' },
]

describe('closestScreen', () => {
  it('files a sub-screen under the screen it belongs to', () => {
    expect(closestScreen(screens, '/aligner/photos/compare')).toBe('/aligner/photos')
    expect(closestScreen(screens, '/aligner')).toBe('/aligner')
  })

  it('falls back to the whole app', () => {
    expect(closestScreen(screens, null)).toBeNull()
    expect(closestScreen(screens, '/calendar')).toBeNull()
    expect(closestScreen(screens, '/alignerx')).toBeNull()
  })
})

describe('rememberScreen', () => {
  beforeEach(() => sessionStorage.clear())

  it('keeps the last screen per app, but never Settings', () => {
    rememberScreen('aligner', '/aligner/photos')
    rememberScreen('aligner', '/aligner/settings')
    rememberScreen('calendar', '/calendar/week')
    expect(lastScreen('aligner')).toBe('/aligner/photos')
    expect(lastScreen('calendar')).toBe('/calendar/week')
  })

  it('knows nothing before any screen was seen', () => {
    expect(lastScreen('aligner')).toBeNull()
  })
})

describe('lastApp', () => {
  beforeEach(() => localStorage.clear())

  it('is the app opened last on this device, its Settings included', () => {
    rememberScreen('aligner', '/aligner/photos')
    rememberScreen('calendar', '/calendar/settings')
    sessionStorage.clear()
    expect(lastApp()).toBe('calendar')
  })

  it('is none before any app was opened', () => {
    expect(lastApp()).toBeNull()
  })
})
