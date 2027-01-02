import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MoneyFriendAvatar } from './money-friend-avatar.component'

it('shows the first letter in the friend’s own colour, hidden from screen readers', () => {
  render(<MoneyFriendAvatar friend={{ name: ' mei', colour: 7 }} />)
  const avatar = screen.getByText('M')
  expect(avatar).toHaveAttribute('aria-hidden')
  expect(avatar).toHaveClass('bg-(--money-friend-1)')
})
