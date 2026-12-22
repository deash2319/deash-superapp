import { render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { WeddingHomeScreen } from '../screens/wedding-home.screen'
import { WeddingStore, type WeddingStart } from './wedding-store.component'

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => stubDesktopWindow())
afterEach(() => vi.unstubAllGlobals())

const renderHome = async (start: WeddingStart = 'sample') => {
  render(
    <WeddingStore start={start}>
      <WeddingHomeScreen />
    </WeddingStore>,
  )
  return screen.findByRole('navigation', { name: 'Planner' })
}

it('keeps the countdown and every card the phone shows', async () => {
  const cards = await renderHome()
  expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
  expect(screen.getByText('142')).toBeInTheDocument()
  expect(screen.getByText('6 June 2030')).toBeInTheDocument()
  const links = within(cards).getAllByRole('link')
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '/wedding/guests',
    '/wedding/seating',
    '/wedding/expenses',
    '/wedding/vendors',
    '/wedding/todo',
  ])
  expect(screen.getByRole('link', { name: /^Expenses/ })).toHaveTextContent(
    '$4,080 spent · a payment is 2 days late',
  )
})

it('leaves the gear to the sidebar, and still offers to set the date', async () => {
  await renderHome('empty')
  expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Set the date' })).toHaveAttribute(
    'href',
    '/wedding/settings',
  )
})
