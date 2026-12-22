import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HeartIcon, SmileIcon } from 'lucide-react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AppSidebar,
  AppSidebarFrame,
  isCurrentHref,
  isCurrentTab,
  type SidebarApp,
} from './app-sidebar'
import { APP_SIDEBAR_KEY } from './use-app-sidebar-fold.hook'

const navigation = vi.hoisted(() => ({ pathname: '/wedding/guests' }))
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))

const weddingTabs = [
  { href: '/wedding', label: 'Home' },
  { href: '/wedding/guests', label: 'Guests' },
  { href: '/wedding/seating', label: 'Seating' },
  { href: '/wedding/settings', label: 'Settings' },
]

const apps: SidebarApp[] = [
  { slug: 'aligner', name: 'Aligner Tracker', icon: <SmileIcon aria-hidden /> },
  {
    slug: 'wedding',
    name: 'Wedding Planner',
    icon: <HeartIcon aria-hidden />,
    tabs: weddingTabs,
  },
]

const sidebar = () => screen.getByRole('navigation', { name: 'Sidebar' })
const current = (scope: HTMLElement) =>
  within(scope)
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent)

const renderSidebar = (pathname: string | null, fold: 'open' | 'folded' = 'open') =>
  render(<AppSidebar apps={apps} pathname={pathname} fold={fold} onToggle={() => {}} />)

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  navigation.pathname = '/wedding/guests'
})

describe('AppSidebar', () => {
  it('lists every app and marks the open one', () => {
    renderSidebar('/aligner/progress')

    const top = within(sidebar())
      .getAllByRole('link')
      .map((link) => link.textContent)
    expect(top).toEqual([
      'Home',
      'Ask',
      'Aligner Tracker',
      'Wedding Planner',
      'Feedback',
      'Settings',
    ])
    expect(within(sidebar()).getByRole('link', { name: 'Aligner Tracker' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(sidebar()).getByRole('link', { name: 'Wedding Planner' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('shows tabs only for the open app', () => {
    const { rerender } = renderSidebar('/aligner')
    expect(screen.queryByRole('navigation', { name: 'Wedding Planner' })).not.toBeInTheDocument()

    rerender(<AppSidebar apps={apps} pathname="/wedding" fold="open" onToggle={() => {}} />)
    const tabs = screen.getByRole('navigation', { name: 'Wedding Planner' })
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Home', 'Guests', 'Seating', 'Settings'])
    // The app holds the page; its tab is the page itself.
    expect(within(sidebar()).getByRole('link', { name: 'Wedding Planner' })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it('marks Guests on /wedding/guests/dinner, and not Home', () => {
    renderSidebar('/wedding/guests/dinner')

    expect(current(screen.getByRole('navigation', { name: 'Wedding Planner' }))).toEqual(['Guests'])
  })

  it('marks the app home tab only on its own address, and Settings on its own', () => {
    renderSidebar('/wedding')
    expect(current(screen.getByRole('navigation', { name: 'Wedding Planner' }))).toEqual(['Home'])
  })

  it('marks the hub links on their own screens', () => {
    renderSidebar('/ask/history')
    expect(current(sidebar())).toEqual(['Ask'])
  })

  it('marks nothing before the address is known', () => {
    renderSidebar(null)
    expect(current(sidebar())).toEqual([])
  })

  it('folded, shows icons whose links keep their names, and hides the tabs', () => {
    renderSidebar('/wedding/guests', 'folded')

    expect(within(sidebar()).getByRole('link', { name: 'Wedding Planner' })).toHaveAttribute(
      'href',
      '/wedding',
    )
    expect(within(sidebar()).getByText('Wedding Planner')).toHaveClass('sr-only')
    expect(screen.queryByRole('navigation', { name: 'Wedding Planner' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Expand the sidebar' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('shows only from 1024 px', () => {
    renderSidebar('/')
    expect(sidebar()).toHaveClass('hidden', 'lg:flex')
  })
})

describe('AppSidebarFrame', () => {
  // A 1440 px window, where the sidebar starts open.
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  })

  const renderFrame = () =>
    render(
      <AppSidebarFrame apps={apps}>
        <p>Screen</p>
      </AppSidebarFrame>,
    )

  it('puts the page beside the sidebar and says how much room the sidebar takes', () => {
    const { container } = renderFrame()

    expect(screen.getByText('Screen')).toBeInTheDocument()
    expect(container.firstElementChild).toHaveAttribute('data-sidebar', 'open')
    expect(container.firstElementChild).toHaveClass('lg:flex-row')
  })

  it('folds to icons that keep their names, and remembers it', async () => {
    const user = userEvent.setup()
    const { container, unmount } = renderFrame()

    await user.click(screen.getByRole('button', { name: 'Collapse the sidebar' }))

    expect(container.firstElementChild).toHaveAttribute('data-sidebar', 'folded')
    expect(within(sidebar()).getByRole('link', { name: 'Aligner Tracker' })).toBeInTheDocument()
    expect(within(sidebar()).getByRole('link', { name: 'Settings' })).toBeInTheDocument()
    expect(localStorage.getItem(APP_SIDEBAR_KEY)).toBe('folded')

    unmount()
    const again = renderFrame()
    expect(again.container.firstElementChild).toHaveAttribute('data-sidebar', 'folded')
    expect(screen.getByRole('button', { name: 'Expand the sidebar' })).toBeInTheDocument()
  })

  it('works when storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const user = userEvent.setup()
    const { container } = renderFrame()

    await user.click(screen.getByRole('button', { name: 'Collapse the sidebar' }))
    expect(container.firstElementChild).toHaveAttribute('data-sidebar', 'folded')
    await user.click(screen.getByRole('button', { name: 'Expand the sidebar' }))
    expect(container.firstElementChild).toHaveAttribute('data-sidebar', 'open')
  })

  it('reads the address for the open app', () => {
    navigation.pathname = '/wedding/seating'
    renderFrame()

    expect(current(screen.getByRole('navigation', { name: 'Wedding Planner' }))).toEqual([
      'Seating',
    ])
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

describe('isCurrentTab', () => {
  const tabs = weddingTabs

  it('matches the first tab only on its exact address', () => {
    expect(isCurrentTab('/wedding', tabs, 0)).toBe(true)
    expect(isCurrentTab('/wedding/guests', tabs, 0)).toBe(false)
  })

  it('matches the other tabs on the screens under them', () => {
    expect(isCurrentTab('/wedding/guests/new', tabs, 1)).toBe(true)
    expect(isCurrentTab('/wedding/guestsx', tabs, 1)).toBe(false)
  })
})
