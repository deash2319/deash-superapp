import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingVendorsScreen } from './wedding-vendors.screen'

it('shows its title', () => {
  render(<WeddingVendorsScreen />)
  expect(screen.getByRole('heading', { level: 1, name: 'Vendors' })).toBeInTheDocument()
})
