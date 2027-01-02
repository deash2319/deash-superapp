import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { renderWithFriends } from '../components/money-friends.fixture'
import { MoneyFriendGroupsScreen } from './money-friend-groups.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

it('lists the groups, and opens one or a new one', async () => {
  const user = userEvent.setup()
  await renderWithFriends(<MoneyFriendGroupsScreen />)
  await user.click(screen.getByRole('button', { name: /Dance crew\s*3 people/ }))
  expect(screen.getByRole('dialog', { name: 'Dance crew' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Close' }))
  await user.click(screen.getByRole('button', { name: 'New group' }))
  expect(screen.getByRole('dialog', { name: 'New group' })).toBeInTheDocument()
})
