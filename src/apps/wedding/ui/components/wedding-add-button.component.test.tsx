import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WeddingAddButton, WeddingAddLink } from './wedding-add-button.component'

it('opens a form as a link, or something on the page as a button', () => {
  const onClick = vi.fn()
  render(
    <>
      <WeddingAddLink href="/wedding/guests/new">+ Add guest</WeddingAddLink>
      <WeddingAddButton onClick={onClick}>+ Add task</WeddingAddButton>
    </>,
  )
  expect(screen.getByRole('link', { name: '+ Add guest' })).toHaveAttribute(
    'href',
    '/wedding/guests/new',
  )
  fireEvent.click(screen.getByRole('button', { name: '+ Add task' }))
  expect(onClick).toHaveBeenCalledOnce()
})
