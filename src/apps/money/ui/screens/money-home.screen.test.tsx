import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MoneyHomeScreen } from './money-home.screen'

it('shows the app name', () => {
  render(<MoneyHomeScreen />)
  expect(screen.getByRole('heading', { name: 'Money' })).toBeInTheDocument()
})
