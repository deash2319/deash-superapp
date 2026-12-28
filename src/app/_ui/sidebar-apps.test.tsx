import { render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { appRegistry } from '@/apps/registry'
import { WeddingShell } from '@/apps/wedding'
import { AppSidebar } from '@/lib/ui/app-sidebar'
import { sidebarApps } from './sidebar-apps'

vi.mock('next/navigation', () => ({ usePathname: () => '/wedding/guests' }))
vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: () => null }))

it('lists every app that is not archived, in the registry order, with its tabs', () => {
  const apps = sidebarApps()

  expect(apps.map((app) => app.slug)).toEqual(
    appRegistry.filter((app) => app.status !== 'archived').map((app) => app.slug),
  )
  expect(apps.find((app) => app.slug === 'wedding')?.tabs?.at(-1)).toEqual({
    href: '/wedding/settings',
    label: 'Settings',
  })
})

it('draws each icon ahead, hidden from screen readers', () => {
  const { container } = render(<>{sidebarApps()[0]?.icon}</>)

  expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
})

it('sidebar and bottom bar show the same wedding tabs', () => {
  render(
    <AppSidebar apps={sidebarApps()} pathname="/wedding/guests" fold="open" onToggle={() => {}} />,
  )
  render(
    <WeddingShell>
      <p>Screen</p>
    </WeddingShell>,
  )

  const sidebar = screen.getByRole('navigation', { name: 'Sidebar' })
  const [inSidebar, bar] = screen.getAllByRole('navigation', { name: 'Wedding Planner' }) as [
    HTMLElement,
    HTMLElement,
  ]
  expect(sidebar).toContainElement(inSidebar)
  const links = (nav: HTMLElement) =>
    within(nav)
      .getAllByRole('link')
      .map((link) => [
        link.textContent,
        link.getAttribute('href'),
        link.getAttribute('aria-current'),
      ])
  // Settings sits behind Home's gear on phones, so only the sidebar lists it.
  expect(links(inSidebar).slice(0, -1)).toEqual(links(bar))
  expect(links(inSidebar).at(-1)).toEqual(['Settings', '/wedding/settings', null])
})
