import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import {
  NookAction,
  NookBack,
  NookHeader,
  NookHeading,
  NookIconLink,
  NookLink,
} from './nook-header.component'

it('has a title, its actions and the way back', () => {
  render(
    <NookHeader
      title="Quotes"
      back={{ href: '/nook', label: 'Back to Library' }}
      actions={
        <NookIconLink href="/nook/add" label="Add a book">
          +
        </NookIconLink>
      }
    />,
  )
  expect(screen.getByRole('heading', { level: 1, name: 'Quotes' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to Library' })).toHaveAttribute('href', '/nook')
  expect(screen.getByRole('link', { name: 'Add a book' })).toHaveAttribute('href', '/nook/add')
})

it('can go back a step on the same screen', () => {
  const onBack = vi.fn()
  render(<NookBack label="Back to search" onBack={onBack} />)
  fireEvent.click(screen.getByRole('button', { name: 'Back to search' }))
  expect(onBack).toHaveBeenCalled()
})

it('never sends a form by accident', () => {
  render(
    <>
      <NookHeading end={<NookAction>Add note</NookAction>}>Notes</NookHeading>
      <NookLink href="/nook">Library</NookLink>
    </>,
  )
  expect(screen.getByRole('button', { name: 'Add note' })).toHaveAttribute('type', 'button')
  expect(screen.getByRole('heading', { level: 2, name: 'Notes' })).toBeInTheDocument()
})
