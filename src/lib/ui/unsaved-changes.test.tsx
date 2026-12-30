import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { UnsavedChanges } from './unsaved-changes'

const renderQuestion = (takesFocus?: boolean) => {
  const onKeepEditing = vi.fn()
  const onDiscard = vi.fn()
  render(
    <UnsavedChanges
      about="dinner"
      onKeepEditing={onKeepEditing}
      onDiscard={onDiscard}
      takesFocus={takesFocus}
    />,
  )
  return { onKeepEditing, onDiscard }
}

it('names what has unsaved changes and passes on the answer', () => {
  const { onKeepEditing, onDiscard } = renderQuestion()
  expect(screen.getByRole('alertdialog', { name: 'Unsaved changes' })).toHaveTextContent(
    'You have unsaved changes to dinner.',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(onKeepEditing).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
  expect(onDiscard).toHaveBeenCalledOnce()
})

it('leaves the focus alone, unless it can come up out of sight', () => {
  renderQuestion()
  expect(document.body).toHaveFocus()
})

it('takes the focus to the safe answer when asked to, which scrolls it into view', () => {
  renderQuestion(true)
  expect(screen.getByRole('button', { name: 'Keep editing' })).toHaveFocus()
})
