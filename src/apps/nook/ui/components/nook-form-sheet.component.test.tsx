import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NookFormSheet } from './nook-form-sheet.component'

const open = (isDirty: boolean) => {
  const onClose = vi.fn()
  render(
    <NookFormSheet title="Add a note" isOpen onClose={onClose} isDirty={isDirty}>
      <p>Form</p>
    </NookFormSheet>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  return onClose
}

it('closes at once when nothing was typed', () => expect(open(false)).toHaveBeenCalled())

it('asks before dropping what was typed', () => {
  const onClose = open(true)
  expect(onClose).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
  expect(onClose).toHaveBeenCalledOnce()
})
