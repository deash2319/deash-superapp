import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingSeatingScreen } from './wedding-seating.screen'

it('shows its title', () => {
  render(<WeddingSeatingScreen />)
  expect(screen.getByRole('heading', { level: 1, name: 'Seating' })).toBeInTheDocument()
})
