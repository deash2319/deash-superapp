import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MoneyAvatar } from './money-avatar.component'

it('shows the first letter of a name, as decoration', () => {
  render(<MoneyAvatar name=" mei" />)
  expect(screen.getByText('M')).toHaveAttribute('aria-hidden')
})

it('has an edge where the other person is as pale as what is behind them', () => {
  render(<MoneyAvatar name="Ash" />)
  expect(screen.getByText('A')).toHaveClass('border')
})

it('has something to show for a name without letters', () => {
  render(<MoneyAvatar name="" tone="me" />)
  expect(screen.getByText('?')).toBeInTheDocument()
})
