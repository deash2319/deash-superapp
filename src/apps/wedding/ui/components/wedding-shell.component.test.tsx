import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { supabaseEnv } from '@/lib/supabase/env'
import { getWeddingOverviewAction } from '../../server/wedding.actions'
import { createMockWeddingContainer } from '../../server/wedding.container'
import { WeddingShell } from './wedding-shell.component'

const navigation = vi.hoisted(() => ({ pathname: '/wedding' }))
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))
vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: vi.fn() }))
vi.mock('../../server/wedding.actions', () => ({ getWeddingOverviewAction: vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(supabaseEnv).mockReturnValue(null)
  navigation.pathname = '/wedding'
  sessionStorage.clear()
})

const renderShell = () =>
  render(
    <WeddingShell>
      <p>Screen</p>
    </WeddingShell>,
  )

it('shows the screen, once the planner has loaded, with the six tabs at the bottom', async () => {
  renderShell()
  expect(await screen.findByText('Screen')).toBeInTheDocument()
  const nav = screen.getByRole('navigation', { name: 'Wedding Planner' })
  expect(nav).toHaveTextContent('HomeGuestsSeatingExpensesVendorsTo-do')
  expect(screen.getByRole('link', { name: 'To-do' })).toHaveAttribute('href', '/wedding/todo')
})

it.each([
  ['/wedding', 'Home'],
  ['/wedding/guests', 'Guests'],
  ['/wedding/guests/new', 'Guests'],
  ['/wedding/seating/abc', 'Seating'],
  ['/wedding/expenses', 'Expenses'],
  ['/wedding/vendors', 'Vendors'],
  ['/wedding/todo', 'To-do'],
  ['/wedding/settings', undefined],
])('marks the tab for %s', (pathname, tab) => {
  navigation.pathname = pathname
  renderShell()
  const current = screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
  expect(current.map((link) => link.textContent)).toEqual(tab ? [tab] : [])
})

it('remembers the last screen, so feedback from Settings knows what it is about', () => {
  navigation.pathname = '/wedding/vendors'
  renderShell()
  expect(sessionStorage.getItem('feedback-last-screen:wedding')).toBe('/wedding/vendors')
})

it('shows the planner the server read straight away, without loading it again', async () => {
  vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' } as never)
  const initial = await createMockWeddingContainer('empty', new Date()).getOverview()
  render(
    <WeddingShell initial={initial}>
      <p>Screen</p>
    </WeddingShell>,
  )
  expect(screen.getByText('Screen')).toBeInTheDocument()
  await Promise.resolve()
  expect(getWeddingOverviewAction).not.toHaveBeenCalled()
})

it('leaves the tabs to the sidebar from 1024 px, and lets a desktop screen use the full width', async () => {
  const { container } = renderShell()
  await screen.findByText('Screen')
  expect(screen.getByRole('navigation', { name: 'Wedding Planner' })).toHaveClass('lg:hidden')
  expect(container.firstElementChild).toHaveClass('max-w-lg', 'lg:has-data-desktop:max-w-none')
})
