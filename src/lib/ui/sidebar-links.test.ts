import { describe, expect, it } from 'vitest'
import { isCurrentHref, isCurrentTab } from './sidebar-links'

describe('isCurrentHref', () => {
  it('matches the same address and the screens under it', () => {
    expect(isCurrentHref('/ask', '/ask')).toBe(true)
    expect(isCurrentHref('/ask/0b1f', '/ask')).toBe(true)
  })

  it('does not match a look-alike address, Home on other screens, or an unknown address', () => {
    expect(isCurrentHref('/asking', '/ask')).toBe(false)
    expect(isCurrentHref('/ask', '/')).toBe(false)
    expect(isCurrentHref(null, '/ask')).toBe(false)
  })
})

describe('isCurrentTab', () => {
  const tabs = [
    { href: '/wedding', label: 'Home' },
    { href: '/wedding/guests', label: 'Guests' },
    { href: '/wedding/settings', label: 'Settings' },
  ]

  it('matches the first tab only on its exact address', () => {
    expect(isCurrentTab('/wedding', tabs, 0)).toBe(true)
    expect(isCurrentTab('/wedding/guests', tabs, 0)).toBe(false)
  })

  it('matches the other tabs on the screens under them', () => {
    expect(isCurrentTab('/wedding/guests/new', tabs, 1)).toBe(true)
    expect(isCurrentTab('/wedding/guestsx', tabs, 1)).toBe(false)
  })
})
