import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MoneyStickyAction } from './money-sticky-action.component'

it('holds the button, and says it lies over the page', () => {
  render(
    <MoneyStickyAction>
      <button>Add a bill</button>
    </MoneyStickyAction>,
  )
  expect(screen.getByRole('button', { name: 'Add a bill' }).parentElement).toHaveAttribute(
    'data-over-page',
  )
})
