import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MoneySignedAmount } from './money-signed-amount.component'

it('shows what comes with a plus, and what you owe with a minus in red', () => {
  render(
    <>
      <MoneySignedAmount cents={6338} />
      <MoneySignedAmount cents={-1500} />
    </>,
  )
  expect(screen.getByText('+$63.38')).not.toHaveClass('text-destructive')
  expect(screen.getByText('−$15.00')).toHaveClass('text-destructive')
})
