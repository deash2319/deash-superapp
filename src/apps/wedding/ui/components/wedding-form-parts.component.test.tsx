import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import {
  WeddingBackHeader,
  WeddingFormFooter,
  WeddingMissing,
  WeddingRemove,
} from './wedding-form-parts.component'

it('heads a form with a way back', () => {
  render(<WeddingBackHeader kicker="Seating" title="Edit table" backHref="/wedding/seating" />)
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Edit table')
  expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/wedding/seating')
})

it('ends a form with Save, Cancel and any problem', () => {
  const { container } = render(
    <form>
      <WeddingFormFooter saveLabel="Save table" cancelHref="/x" error="Name it." isSaving />
    </form>,
  )
  expect(screen.getByRole('button', { name: 'Save table' })).toBeDisabled()
  expect(screen.getByRole('alert')).toHaveTextContent('Name it.')
  expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/x')
  // After the last field, not over the form while it scrolls (Deon, 2 Jan).
  expect(container.querySelector('.sticky, [data-above-bar]')).toBeNull()
})

it('in a desktop panel, keeps Save in place and makes Cancel close the panel', () => {
  const onCancel = vi.fn()
  const { container } = render(
    <form>
      <WeddingFormFooter
        saveLabel="Save guest"
        cancelHref="/x"
        error={null}
        isSaving={false}
        placement="panel"
        onCancel={onCancel}
      />
    </form>,
  )
  expect(container.querySelector('form > div')).not.toHaveClass('sticky')
  expect(screen.queryByRole('link', { name: 'Cancel' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onCancel).toHaveBeenCalled()
})

it('asks before removing', () => {
  const handlers = { onAsk: vi.fn(), onKeep: vi.fn(), onRemove: vi.fn() }
  const props = { label: 'Remove this table', question: 'Remove it?', ...handlers }
  const { rerender } = render(<WeddingRemove {...props} isConfirming={false} />)
  fireEvent.click(screen.getByRole('button', { name: 'Remove this table' }))
  expect(handlers.onAsk).toHaveBeenCalled()
  rerender(<WeddingRemove {...props} isConfirming />)
  expect(screen.getByRole('alert')).toHaveTextContent('Remove it?')
  fireEvent.click(screen.getByRole('button', { name: 'Keep' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
  expect(handlers.onKeep).toHaveBeenCalled()
  expect(handlers.onRemove).toHaveBeenCalled()
})

it('says when the row is gone', () => {
  render(<WeddingMissing title="That table is gone" backHref="/s" backLabel="Back to seating" />)
  expect(screen.getByText('That table is gone')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to seating' })).toHaveAttribute('href', '/s')
})
