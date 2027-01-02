import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { FriendsApp } from '../../server/fitness-friend.client'
import { createTestFriendsApp } from '../fitness-friend-test-app'
import { useSharing } from '../hooks/use-fitness-sharing.hook'
import { FriendPasteSheet } from './fitness-friend-paste-sheet.component'

const connected = vi.fn()
const Harness = ({ app }: { app: FriendsApp }) => (
  <FriendPasteSheet
    open
    onClose={() => {}}
    onConnected={connected}
    app={app}
    sharing={useSharing(app, { isPaused: false, items: ['workouts'] })}
  />
)
const paste = (text: string) => {
  fireEvent.change(screen.getByLabelText('Their invite'), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }))
}

it('shows what they will see, then connects with the whole message', async () => {
  const app = createTestFriendsApp()
  render(<Harness app={app} />)
  expect(await screen.findByText('East Coast run')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Connect' })).toBeDisabled()
  paste('Add me: https://bee.example.com/f#code')
  await waitFor(() => expect(connected).toHaveBeenCalled())
  expect(app.join).toHaveBeenCalledWith('Add me: https://bee.example.com/f#code')
})

it.each([
  ['not-an-invite', /not a friend invite/],
  ['same-app', /this same app/],
  ['invite-used', /already used or has expired/],
  ['no-answer', /did not answer/],
  ['signed-out', /signed out/],
] as const)('says why for %s, and keeps what was pasted', async (error, words) => {
  const join = vi.fn(async () => ({ ok: false as const, error }))
  render(<Harness app={createTestFriendsApp({ join })} />)
  paste('hello')
  expect(await screen.findByRole('alert')).toHaveTextContent(words)
  expect(screen.getByLabelText('Their invite')).toHaveDisplayValue('hello')
})

it('says so when our own side could not be reached', async () => {
  const join = vi.fn(() => Promise.reject(new TypeError('offline')))
  render(<Harness app={createTestFriendsApp({ join })} />)
  paste('hello')
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not connect')
})
