import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingGuestsScreen } from './wedding-guests.screen'

it('shows its title', () => {
  render(<WeddingGuestsScreen />)
  expect(screen.getByRole('heading', { level: 1, name: 'Guest list' })).toBeInTheDocument()
})
