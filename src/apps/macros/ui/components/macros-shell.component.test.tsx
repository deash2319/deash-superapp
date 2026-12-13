import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { MacrosShell } from './macros-shell.component'

const navigation = vi.hoisted(() => ({ pathname: '/macros' }))
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))

beforeEach(() => {
  navigation.pathname = '/macros'
  sessionStorage.clear()
})

it('shows the screen with a tab bar at the bottom', async () => {
  render(
    <MacrosShell>
      <p>Screen</p>
    </MacrosShell>,
  )
  expect(await screen.findByText('Screen')).toBeInTheDocument()
  const nav = screen.getByRole('navigation', { name: 'Macros' })
  expect(nav).toHaveTextContent('TodayWeekSettings')
  expect(screen.getByRole('link', { name: 'Week' })).toHaveAttribute('href', '/macros/week')
})

it.each([
  ['/macros', 'Today'],
  ['/macros/week', 'Week'],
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
  expect(sessionStorage.getItem('feedback-last-screen:macros')).toBe('/macros/week')
})
