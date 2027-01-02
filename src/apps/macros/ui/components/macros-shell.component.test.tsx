import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { supabaseEnv } from '@/lib/supabase/env'
import { getMacrosOverviewAction } from '../../server/macros.actions'
import { MacrosShell } from './macros-shell.component'

const navigation = vi.hoisted(() => ({ pathname: '/macros' }))
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))
vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: vi.fn(() => null) }))
vi.mock('../../server/macros.actions', () => ({ getMacrosOverviewAction: vi.fn() }))

beforeEach(() => {
  navigation.pathname = '/macros'
  sessionStorage.clear()
  vi.mocked(supabaseEnv).mockReturnValue(null)
  vi.mocked(getMacrosOverviewAction).mockReset()
})

it('shows the screen with a tab bar at the bottom', async () => {
  render(
    <MacrosShell>
      <p>Screen</p>
    </MacrosShell>,
  )
  expect(await screen.findByText('Screen')).toBeInTheDocument()
  const nav = screen.getByRole('navigation', { name: 'Macros' })
  expect(nav).toHaveTextContent('TodayWeekPhotosSettings')
  expect(screen.getByRole('link', { name: 'Week' })).toHaveAttribute('href', '/macros/week')
})

it.each([
  ['/macros', 'Today'],
  ['/macros/week', 'Week'],
  ['/macros/photos', 'Photos'],
  ['/macros/settings', 'Settings'],
])('marks the tab for %s', async (pathname, tab) => {
  navigation.pathname = pathname
  render(
    <MacrosShell>
      <p>Screen</p>
    </MacrosShell>,
  )
  await screen.findByText('Screen')
  const current = screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
  expect(current.map((link) => link.textContent)).toEqual([tab])
})

it('remembers the last screen, so feedback from Settings knows what it is about', async () => {
  navigation.pathname = '/macros/week'
  render(
    <MacrosShell>
      <p>Screen</p>
    </MacrosShell>,
  )
  await screen.findByText('Screen')
  // The tracker writes in an effect, which can run just after the screen shows.
  await waitFor(() =>
    expect(sessionStorage.getItem('feedback-last-screen:macros')).toBe('/macros/week'),
  )
})

it('reads from the database when Supabase is set up', async () => {
  vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' })
  vi.mocked(getMacrosOverviewAction).mockResolvedValue({
    ok: true,
    value: {
      targets: { calories: 2200, proteinG: 130, carbsG: 250, fatG: 70 },
      usesDefaultTargets: true,
      burns: [],
      marks: [],
      entries: [],
    },
  })
  render(
    <MacrosShell>
      <p>Screen</p>
    </MacrosShell>,
  )
  expect(await screen.findByText('Screen')).toBeInTheDocument()
  expect(getMacrosOverviewAction).toHaveBeenCalled()
})

it('uses sample data when Supabase is not set up', async () => {
  render(
    <MacrosShell>
      <p>Screen</p>
    </MacrosShell>,
  )
  expect(await screen.findByText('Screen')).toBeInTheDocument()
  expect(getMacrosOverviewAction).not.toHaveBeenCalled()
})

it('shows the foods the server read straight away, without loading them again', async () => {
  vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' } as never)
  const initial = {
    targets: { calories: 2200, proteinG: 130, carbsG: 250, fatG: 70 },
    entries: [],
    usesDefaultTargets: true,
    burns: [],
    marks: [],
  }
  render(
    <MacrosShell initial={initial}>
      <p>Screen</p>
    </MacrosShell>,
  )
  expect(screen.getByText('Screen')).toBeInTheDocument()
  await waitFor(() => expect(sessionStorage.length).toBeGreaterThan(0))
  expect(getMacrosOverviewAction).not.toHaveBeenCalled()
})
