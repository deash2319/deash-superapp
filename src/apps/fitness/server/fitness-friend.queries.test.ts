import { expect, it, vi } from 'vitest'
import { NOTHING_SHARED } from '../domain/fitness-friend-sharing.entity'
import { getSignedInFriends } from './fitness-friend.container'
import { loadFriendsStart } from './fitness-friend.queries'

vi.mock('./fitness-friend.container', () => ({ getSignedInFriends: vi.fn() }))

it('opens on names and switches, and asks no friend’s app', async () => {
  const readFriends = vi.fn()
  vi.mocked(getSignedInFriends).mockResolvedValue({
    viewerId: 'p1',
    listFriends: async () => [{ id: 'f1', name: 'Ant' }],
    getSharing: async () => NOTHING_SHARED,
    readFriends,
  } as never)
  expect(await loadFriendsStart()).toEqual({
    viewerId: 'p1',
    friends: [{ id: 'f1', name: 'Ant' }],
    sharing: NOTHING_SHARED,
  })
  expect(readFriends).not.toHaveBeenCalled()
})

it('is null signed out', async () => {
  vi.mocked(getSignedInFriends).mockResolvedValue(null)
  expect(await loadFriendsStart()).toBeNull()
})
