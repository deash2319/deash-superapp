import { render, screen } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { WeddingStore, type WeddingStart } from '../components/wedding-store.component'
import { WeddingHomeScreen } from './wedding-home.screen'

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())

const renderHome = async (start: WeddingStart = 'sample') => {
  render(
    <WeddingStore start={start}>
      <WeddingHomeScreen />
    </WeddingStore>,
  )
  return screen.findByRole('navigation', { name: 'Planner' })
}

it('counts down to the day', async () => {
  await renderHome()
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Wedding Planner')
  expect(screen.getByText('142')).toBeInTheDocument()
  expect(screen.getByText('days to go')).toBeInTheDocument()
  expect(screen.getByText('6 June 2030')).toBeInTheDocument()
})

it('says where each part of the planner stands', async () => {
  const cards = await renderHome()
  expect(screen.getByRole('link', { name: /^Guests/ })).toHaveTextContent(
    'Church 10 yes of 16 · Dinner 13 yes of 17 · 24 seats free, 3 on the waitlist',
  )
  expect(screen.getByRole('link', { name: /^Seating/ })).toHaveTextContent(
    '4 tables · 11 of 16 seated',
  )
  expect(screen.getByRole('link', { name: /^Expenses/ })).toHaveTextContent(
    '$4,080 spent · a payment is 2 days late',
  )
  expect(screen.getByRole('link', { name: /^Vendors/ })).toHaveTextContent(
    '6 vendors · 2 payments due soon',
  )
  expect(screen.getByRole('link', { name: /^To-do/ })).toHaveTextContent(
    'Next: Confirm the menu tasting',
  )
  expect(screen.getByRole('link', { name: /^Seating/ })).toHaveAttribute('href', '/wedding/seating')
  expect(cards.querySelectorAll('a')).toHaveLength(5)
})

it('starts a new planner with the date to set and empty parts', async () => {
  const cards = await renderHome('empty')
  expect(screen.getByRole('link', { name: 'Set the date' })).toHaveAttribute(
    'href',
    '/wedding/settings',
  )
  expect(cards).toHaveTextContent('No guests yet')
  expect(cards).toHaveTextContent('No tables yet')
  expect(cards).toHaveTextContent('Nothing spent yet')
  expect(cards).toHaveTextContent('No vendors yet')
  expect(cards).toHaveTextContent('Nothing on the list yet')
})

it('reaches Settings from the gear', async () => {
  await renderHome()
  expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute(
    'href',
    '/wedding/settings',
  )
})
