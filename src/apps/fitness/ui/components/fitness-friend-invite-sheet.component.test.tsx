import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createTestFriendsApp } from '../fitness-friend-test-app'
import { useSharing } from '../hooks/use-fitness-sharing.hook'
import type { FriendsApp } from '../../server/fitness-friend.client'
import { FriendInviteSheet } from './fitness-friend-invite-sheet.component'

const Harness = ({ app }: { app: FriendsApp }) => (
  <FriendInviteSheet
    open
    onClose={() => {}}
    app={app}
    sharing={useSharing(app, { isPaused: false, items: ['workouts'] })}
  />
)
afterEach(() => vi.unstubAllGlobals())

it('shows what they will see first, then makes one link to copy', async () => {
  const writeText = vi.fn(async () => {})
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const app = createTestFriendsApp()
  render(<Harness app={app} />)
  expect(await screen.findByText('East Coast run')).toBeInTheDocument()
  expect(app.invite).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Make an invite' }))
  const link = await screen.findByLabelText('Invite link')
  expect(link).toHaveDisplayValue(/^https:\/\/hub\.example\.com\/api\/friends#a{43}$/)
  expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Copy' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith((link as HTMLInputElement).value))
})

it('opens the phone’s own share sheet where there is one', async () => {
  const share = vi.fn(() => Promise.reject(new Error('closed')))
  vi.stubGlobal('navigator', { share })
  render(<Harness app={createTestFriendsApp()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Make an invite' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Share' }))
  await waitFor(() => expect(share).toHaveBeenCalled())
  expect(screen.getByLabelText('Invite link')).toBeInTheDocument()
})

it('says when no invite could be made', async () => {
  const error = vi.spyOn(toast, 'error').mockReturnValue(1)
  const invite = vi.fn(() => Promise.reject(new TypeError('offline')))
  render(<Harness app={createTestFriendsApp({ invite })} />)
  fireEvent.click(screen.getByRole('button', { name: 'Make an invite' }))
  await waitFor(() => expect(error).toHaveBeenCalledWith(expect.stringContaining('invite')))
  expect(screen.getByRole('button', { name: 'Make an invite' })).toBeEnabled()
})
