import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NOTHING_SHARED } from '../../domain/fitness-friend-sharing.entity'
import { createTestFriendsApp } from '../fitness-friend-test-app'
import { FitnessFriendsScreen } from './fitness-friends.screen'

vi.mock('../../server/fitness-friend.actions', () => ({}))

it('shows the friends under their title, with Refresh beside it', async () => {
  const app = createTestFriendsApp()
  const start = { viewerId: 'me', friends: [{ id: 'f1', name: 'Ant' }], sharing: NOTHING_SHARED }
  render(<FitnessFriendsScreen start={start} preview={app.preview} app={app} />)
  const title = screen.getByRole('heading', { name: 'Friends', level: 1 })
  expect(title.parentElement).toContainElement(screen.getByRole('button', { name: 'Refresh' }))
  expect(await screen.findByText('East Coast run')).toBeInTheDocument()
})
