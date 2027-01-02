import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { FriendsApp } from '../../server/fitness-friend.client'
import type { FriendsStart } from '../../server/fitness-friend.queries'
import { createTestFriendsApp, okFriend } from '../fitness-friend-test-app'
import { FriendsBoard, type FriendsFrameProps } from './fitness-friends-board.component'

vi.mock('../../server/fitness-friend.actions', () => ({}))
beforeEach(() => localStorage.clear())

const START: FriendsStart = {
  viewerId: 'me',
  friends: [{ id: 'f1', name: 'Ant' }],
  sharing: { isPaused: false, items: ['workouts', 'calories', 'protein', 'progress'] },
}
const Frame = ({ refreshButton, children }: FriendsFrameProps) => (
  <>
    {refreshButton}
    {children}
  </>
)
const open = (change: Partial<FriendsApp> = {}, start: FriendsStart | null = START) => {
  const app = createTestFriendsApp(change)
  render(<FriendsBoard start={start} preview={app.preview} app={app} Frame={Frame} />)
  return app
}

it('shows each friend’s day and what they see of me', async () => {
  open()
  const ant = screen.getByRole('listitem', { name: 'Ant' })
  expect(ant).toHaveTextContent('Asking their app…')
  expect(await within(ant).findByText('East Coast run')).toBeInTheDocument()
  const mine = screen.getByRole('region', { name: 'What friends see of me' })
  expect(within(mine).getAllByRole('switch', { checked: true })).toHaveLength(4)
})

it('asks again on Refresh', async () => {
  const app = open()
  const refresh = screen.getByRole('button', { name: 'Refresh' })
  await waitFor(() => expect(refresh).toBeEnabled())
  fireEvent.click(refresh)
  await waitFor(() => expect(app.read).toHaveBeenCalledTimes(2))
})

it('starts with an invite when there are no friends yet', () => {
  open({}, { ...START, friends: [] })
  expect(screen.getByText(/how your friends’ day is going/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Invite a friend' }))
  expect(screen.getByRole('dialog', { name: 'Invite a friend' })).toBeInTheDocument()
})

it('shows a new friend as soon as their invite is pasted', async () => {
  const read = vi.fn(async () => ({ ok: true as const, value: [okFriend()] }))
  open({ read }, { ...START, friends: [] })
  fireEvent.click(screen.getByRole('button', { name: 'Paste an invite' }))
  const form = screen.getByRole('form', { name: 'Paste an invite' })
  fireEvent.change(within(form).getByLabelText('Their invite'), { target: { value: 'link' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Connect' }))
  expect(await screen.findByRole('listitem', { name: 'Ant' })).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('removes a friend after asking once', async () => {
  const app = open()
  await screen.findByText('East Coast run')
  fireEvent.click(screen.getByRole('button', { name: 'Options for Ant' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove Ant' }))
  await waitFor(() => expect(app.remove).toHaveBeenCalledWith('f1'))
  await waitFor(() =>
    expect(screen.queryByRole('listitem', { name: 'Ant' })).not.toBeInTheDocument(),
  )
})

it('says when it could not refresh', async () => {
  open({ read: () => Promise.reject(new TypeError('offline')) })
  expect(await screen.findByText(/Could not refresh/)).toBeInTheDocument()
})

it('says what to do when signed out', () => {
  open({}, null)
  expect(screen.getByRole('alert')).toHaveTextContent('Could not load your friends')
})
