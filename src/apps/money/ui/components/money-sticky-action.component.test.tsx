import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MoneyStickyAction } from './money-sticky-action.component'

it('holds the button, and says it lies over the page', () => {
  render(
    <MoneyStickyAction>
      <button>Add a bill</button>
    </MoneyStickyAction>,
  )
  const over = screen.getByRole('button', { name: 'Add a bill' }).parentElement
  expect(over).toHaveAttribute('data-over-page')
  // The list must not show again between the button and the tab bar. In Glass on a laptop the bar floats.
  expect(over).toHaveClass('after:bg-background', 'lg:in-data-[hub-style=glass]:after:hidden')
})
