import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { HubNav, HubNavBars, isCurrentHref } from './hub-nav.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/settings' }))

const apps = [{ slug: 'aligner', name: 'Aligner Tracker' }]

describe('HubNav', () => {
  it('gives phones a bar with Home, Ask, Feedback and Settings', () => {
    render(<HubNav apps={apps} />)

    const links = within(screen.getByRole('navigation', { name: 'Bar' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Home', 'Ask', 'Feedback', 'Settings'])
    expect(links[3]).toHaveAttribute('aria-current', 'page')
    expect(links[0]).not.toHaveAttribute('aria-current')
  })

  it('gives wide screens a sidebar that also lists the apps', () => {
    render(<HubNav apps={apps} />)

    const links = within(screen.getByRole('navigation', { name: 'Sidebar' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      'Home',
      'Ask',
      'Aligner Tracker',
      'Feedback',
      'Settings',
    ])
  })

  it('marks no link as current before the address is known', () => {
    render(<HubNavBars apps={apps} pathname={null} />)

    const links = within(screen.getByRole('navigation', { name: 'Bar' })).getAllByRole('link')
    expect(links.filter((link) => link.hasAttribute('aria-current'))).toEqual([])
  })

  it('keeps Ask marked on a saved chat and on Past chats', () => {
    render(<HubNavBars apps={apps} pathname="/ask/history" />)

    const ask = within(screen.getByRole('navigation', { name: 'Bar' })).getByRole('link', {
      name: 'Ask',
    })
    expect(ask).toHaveAttribute('aria-current', 'page')
  })
})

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
