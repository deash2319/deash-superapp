import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NOTHING_SHARED } from '../../domain/fitness-friend-sharing.entity'
import type { FriendsStart } from '../../server/fitness-friend.queries'
import { createTestFriendsApp } from '../fitness-friend-test-app'
import { FitnessFriendsDesktopScreen } from './fitness-friends-desktop.screen'

vi.mock('../../server/fitness-friend.actions', () => ({}))

const START: FriendsStart = {
  viewerId: 'me',
  friends: [{ id: 'f1', name: 'Ant' }],
  sharing: NOTHING_SHARED,
}
const open = (start: FriendsStart | null) => {
  const app = createTestFriendsApp()
  render(<FitnessFriendsDesktopScreen start={start} preview={app.preview} app={app} />)
}

it('is a laptop page with Refresh in its header', async () => {
  open(START)
  expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
  const header = within(screen.getByRole('banner'))
  expect(header.getByRole('heading', { name: 'Friends', level: 1 })).toBeInTheDocument()
  expect(header.getByRole('button', { name: 'Refresh' })).toBeInTheDocument()
  expect(await screen.findByText('East Coast run')).toBeInTheDocument()
})

it('opens its sheets on the right, as Health’s other pages do', () => {
  open(START)
  fireEvent.click(screen.getByRole('button', { name: 'Invite a friend' }))
  expect(screen.getByRole('dialog', { name: 'Invite a friend' })).toHaveClass('right-0', 'border-l')
})

it('keeps its title when the friends cannot be loaded', () => {
  open(null)
  expect(screen.getByRole('heading', { name: 'Friends', level: 1 })).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('Could not load your friends')
})
