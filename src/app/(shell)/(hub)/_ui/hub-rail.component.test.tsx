import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { HubRail, HubRailBar } from './hub-rail.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/ask/0b1f' }))

const apps = [
  { slug: 'aligner', name: 'Aligner Tracker', shortName: 'Aligners', icon: <svg /> },
  { slug: 'macros', name: 'Macros', icon: <svg /> },
]

describe('HubRailBar', () => {
  it('links to every hub screen and app, by short name', () => {
    render(<HubRailBar apps={apps} pathname="/" />)
    const links = within(screen.getByRole('navigation', { name: 'Hub sidebar' })).getAllByRole(
      'link',
    )
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Home', '/'],
      ['Ask', '/ask'],
      ['Aligners', '/aligner'],
      ['Macros', '/macros'],
      ['Feedback', '/feedback'],
      ['Settings', '/settings'],
    ])
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Home')
  })
})

describe('HubRail', () => {
  it('marks the screen being shown', () => {
    render(<HubRail apps={apps} />)
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Ask')
  })
})
