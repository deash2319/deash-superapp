import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { HubNav } from './hub-nav.component'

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
})
