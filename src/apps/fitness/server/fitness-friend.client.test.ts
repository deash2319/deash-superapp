import { expect, it, vi } from 'vitest'
import * as actions from './fitness-friend.actions'
import { liveFriends } from './fitness-friend.client'

vi.mock('./fitness-friend.actions', () => ({
  readFriendsAction: vi.fn(),
  inviteFriendAction: vi.fn(),
  joinFriendAction: vi.fn(),
  removeFriendAction: vi.fn(),
  saveSharingAction: vi.fn(),
}))

it('sends each call to its server action', async () => {
  const preview = vi.fn(async () => null)
  const app = liveFriends(preview)
  const sharing = { isPaused: false, items: [] }
  await app.read()
  await app.invite()
  await app.join('link')
  await app.remove('f1')
  await app.saveSharing(sharing)
  await app.preview()
  expect(actions.readFriendsAction).toHaveBeenCalled()
  expect(actions.inviteFriendAction).toHaveBeenCalled()
  expect(actions.joinFriendAction).toHaveBeenCalledWith('link')
  expect(actions.removeFriendAction).toHaveBeenCalledWith('f1')
  expect(actions.saveSharingAction).toHaveBeenCalledWith(sharing)
  expect(preview).toHaveBeenCalled()
})
