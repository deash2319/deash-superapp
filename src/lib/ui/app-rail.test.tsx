import { render, screen, within } from '@testing-library/react'
import { usePathname } from 'next/navigation'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRail, AppRailBar } from './app-rail'

vi.mock('next/navigation', () => ({ usePathname: vi.fn() }))

beforeEach(() => {
  vi.mocked(usePathname).mockReturnValue('/ask/0b1f')
})

const apps = [
  { slug: 'aligner', name: 'Aligner Tracker', shortName: 'Aligners', icon: <svg /> },
  { slug: 'macros', name: 'Macros', icon: <svg /> },
]

const wedding = {
  slug: 'wedding',
  name: 'Wedding Planner',
  shortName: 'Wedding',
  icon: <svg />,
  tabs: [
    { href: '/wedding', label: 'Home' },
    { href: '/wedding/guests', label: 'Guests' },
  ],
}

describe('AppRailBar', () => {
  it('links to every hub screen and app, by short name', () => {
    render(<AppRailBar apps={apps} pathname="/" />)
    const links = within(screen.getByRole('navigation', { name: 'Slim sidebar' })).getAllByRole(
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

describe('AppRail', () => {
  it('marks the screen being shown', () => {
    render(<AppRail apps={apps} />)
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Ask')
  })

  it('shows no pages for an app without a list of them', () => {
    vi.mocked(usePathname).mockReturnValue('/macros')
    render(<AppRail apps={apps} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('lists the open app’s pages under its icon, with nothing to fold', () => {
    vi.mocked(usePathname).mockReturnValue('/wedding/guests/dinner')
    render(<AppRail apps={[...apps, wedding]} />)
    const rail = screen.getByRole('navigation', { name: 'Slim sidebar' })
    const pages = within(rail).getByRole('navigation', { name: 'Wedding Planner pages' })
    expect(within(pages).getByRole('link', { current: 'page' })).toHaveTextContent('Guests')
    expect(within(rail).getByRole('link', { name: 'Wedding' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows the pages of the open app only', () => {
    render(<AppRail apps={[...apps, wedding]} />)
    expect(
      screen.queryByRole('navigation', { name: 'Wedding Planner pages' }),
    ).not.toBeInTheDocument()
  })
})
