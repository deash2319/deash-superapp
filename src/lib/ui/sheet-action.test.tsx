import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { SheetAction } from './sheet-action'

it('holds the button over the sheet, with what comes after it below', () => {
  render(
    <SheetAction after={<button>Delete</button>}>
      <button>Save</button>
    </SheetAction>,
  )
  const over = screen.getByRole('button', { name: 'Save' }).parentElement
  expect(over).toHaveAttribute('data-over-page')
  // Sticky counts from inside the sheet's padding, so the bar has to reach past it: the form would
  // show under the button while it scrolls, and its last row would stay covered at the end.
  const padding = '[calc(1rem+env(safe-area-inset-bottom))]'
  expect(over).toHaveClass(`-bottom-${padding}`, `-mb-${padding}`, `pb-${padding}`)
  expect(over).not.toContainElement(screen.getByRole('button', { name: 'Delete' }))
})
