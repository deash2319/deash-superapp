import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { usePathname } from 'next/navigation'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRail, AppRailBar } from './app-rail'
import { APP_RAIL_TABS_KEY } from './use-app-sidebar-fold.hook'

vi.mock('next/navigation', () => ({ usePathname: vi.fn() }))

beforeEach(() => {
  localStorage.clear()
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

  it('lists the open app’s pages beside the rail, and folds them away', async () => {
    localStorage.setItem(APP_RAIL_TABS_KEY, 'open')
    vi.mocked(usePathname).mockReturnValue('/wedding/guests/dinner')
    render(<AppRail apps={[...apps, wedding]} />)
    const pages = screen.getByRole('navigation', { name: 'Wedding Planner pages' })
    expect(within(pages).getByRole('link', { current: 'page' })).toHaveTextContent('Guests')

    await userEvent.click(screen.getByRole('button', { name: 'Hide Wedding Planner pages' }))
    expect(
      screen.queryByRole('navigation', { name: 'Wedding Planner pages' }),
    ).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show Wedding Planner pages' }))
    expect(screen.getByRole('navigation', { name: 'Wedding Planner pages' })).toBeInTheDocument()
  })
})
