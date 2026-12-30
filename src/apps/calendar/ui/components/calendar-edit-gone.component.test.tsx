import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CalendarEditGone } from './calendar-edit-gone.component'

it('says the event was deleted, and offers to add it again or close', () => {
  const onAddAgain = vi.fn()
  const onClose = vi.fn()
  const { rerender } = render(
    <CalendarEditGone isBusy={false} onAddAgain={onAddAgain} onClose={onClose} />,
  )
  expect(screen.getByRole('group', { name: 'This was deleted since you opened it' })).toBeVisible()
  expect(screen.getByText('This was deleted since you opened it')).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: 'Add it again' }))
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(onAddAgain).toHaveBeenCalledOnce()
  expect(onClose).toHaveBeenCalledOnce()

  rerender(<CalendarEditGone isBusy onAddAgain={onAddAgain} onClose={onClose} />)
  expect(screen.getByRole('button', { name: 'Add it again' })).toBeDisabled()
})

it('leaves the keyboard with someone who is typing', () => {
  render(<input aria-label="Title" />)
  screen.getByLabelText('Title').focus()
  render(<CalendarEditGone isBusy={false} onAddAgain={vi.fn()} onClose={vi.fn()} />)
  expect(screen.getByLabelText('Title')).toHaveFocus()
})
