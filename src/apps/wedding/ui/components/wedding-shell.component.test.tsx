import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { WeddingShell } from './wedding-shell.component'

const navigation = vi.hoisted(() => ({ pathname: '/wedding' }))
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))

beforeEach(() => {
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
