import { render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { appRegistry } from '@/apps/registry'
import { WeddingShell } from '@/apps/wedding'
import { AppSidebar } from '@/lib/ui/app-sidebar'
import { sidebarApps } from './sidebar-apps'

vi.mock('next/navigation', () => ({ usePathname: () => '/wedding/guests' }))
vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: () => null }))

it('lists the apps in the registry order with their tabs, Health in place of its two', () => {
  const apps = sidebarApps()

  const slugs = apps.map((app) => app.slug)
  const inOrder = appRegistry.map((app) => app.slug).filter((slug) => slugs.includes(slug))
  expect(slugs).toEqual(inOrder)
  expect(slugs).toEqual(expect.arrayContaining(['aligner', 'calendar', 'health', 'money']))
  expect(slugs).not.toContain('macros')
  expect(slugs).not.toContain('fitness')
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
