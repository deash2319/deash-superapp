import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingHomeScreen } from './wedding-home.screen'

it('opens each part of the planner from a card', () => {
  render(<WeddingHomeScreen />)
  const cards = screen.getByRole('navigation', { name: 'Planner' })
  expect(cards).toHaveTextContent('GuestsSeatingExpensesVendorsTo-do')
  expect(screen.getByRole('link', { name: 'Seating' })).toHaveAttribute('href', '/wedding/seating')
})

it('reaches Settings from the gear', () => {
  render(<WeddingHomeScreen />)
  expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute(
    'href',
    '/wedding/settings',
  )
})
