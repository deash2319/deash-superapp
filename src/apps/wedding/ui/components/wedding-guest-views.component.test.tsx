import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingGuestViews } from './wedding-guest-views.component'

it('links the guest list and the dinner plan, marking the one open', () => {
  render(<WeddingGuestViews current="/wedding/guests/dinner" />)
  expect(screen.getByRole('link', { name: 'Guest list' })).toHaveAttribute(
    'href',
    '/wedding/guests',
  )
  expect(screen.getByRole('link', { name: 'Guest list' })).not.toHaveAttribute('aria-current')
  expect(screen.getByRole('link', { name: 'Dinner plan' })).toHaveAttribute('aria-current', 'page')
})

it('guest views link to Groups and mark it current', () => {
  render(<WeddingGuestViews current="/wedding/guests/groups" />)
  expect(screen.getByRole('link', { name: 'Groups' })).toHaveAttribute(
    'href',
    '/wedding/guests/groups',
  )
  expect(screen.getByRole('link', { name: 'Groups' })).toHaveAttribute('aria-current', 'page')
})
