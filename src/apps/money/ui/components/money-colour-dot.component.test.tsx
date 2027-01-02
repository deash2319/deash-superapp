import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MoneyColourDot } from './money-colour-dot.component'

it('shows one colour without giving it to the page, and says nothing to a screen reader', () => {
  const { container } = render(<MoneyColourDot accent="rust" />)
  expect(container.firstChild).toHaveAttribute('data-money-sample', 'rust')
  expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
})
