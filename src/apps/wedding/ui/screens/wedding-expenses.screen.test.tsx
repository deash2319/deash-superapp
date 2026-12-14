import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingExpensesScreen } from './wedding-expenses.screen'

it('shows its title', () => {
  render(<WeddingExpensesScreen />)
  expect(screen.getByRole('heading', { level: 1, name: 'Expenses' })).toBeInTheDocument()
})
