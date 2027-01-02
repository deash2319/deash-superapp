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
  expect(over).not.toContainElement(screen.getByRole('button', { name: 'Delete' }))
})
