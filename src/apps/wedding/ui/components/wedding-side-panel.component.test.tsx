import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WeddingSidePanel } from './wedding-side-panel.component'

const props = {
  title: 'Mei & Tom',
  focusKey: 'invite-6',
  onClose: vi.fn(),
  askingAbout: null,
  onKeepEditing: vi.fn(),
  onDiscard: vi.fn(),
}

it('opens with focus on its heading, and closes', () => {
  render(
    <WeddingSidePanel {...props}>
      <p>Form</p>
    </WeddingSidePanel>,
  )
  expect(screen.getByRole('region', { name: 'Mei & Tom' })).toHaveTextContent('Form')
  expect(screen.getByRole('heading', { name: 'Mei & Tom' })).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(props.onClose).toHaveBeenCalled()
})

it('asks before dropping unsaved changes', () => {
  render(
    <WeddingSidePanel {...props} askingAbout="Mei & Tom">
      <p>Form</p>
    </WeddingSidePanel>,
  )
  expect(screen.getByRole('alertdialog')).toHaveTextContent(
    'You have unsaved changes to Mei & Tom.',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
  fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
  expect(props.onKeepEditing).toHaveBeenCalled()
  expect(props.onDiscard).toHaveBeenCalled()
})
