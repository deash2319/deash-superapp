import { beforeEach, expect, it, vi } from 'vitest'
import {
  inviteFriendAction,
  joinFriendAction,
  readFriendsAction,
  removeFriendAction,
  saveSharingAction,
} from './fitness-friend.actions'
import { getSignedInFriends } from './fitness-friend.container'

vi.mock('./fitness-friend.container', () => ({ getSignedInFriends: vi.fn() }))
vi.mock('@/lib/time-zone/phone-time-zone', () => ({ getPhoneTimeZone: async () => 'Asia/Tokyo' }))

const ID = '0b8b2c56-6b0e-4b8e-9b57-2f4d1f6f8a10'
const app = {
  readFriends: vi.fn(async () => []),
  keepTimeZone: vi.fn(async () => {}),
  invite: vi.fn(async () => 'https://hub.example.com/api/friends#code'),
  join: vi.fn(async () => ({ ok: true as const, value: { name: 'Ant' } })),
  remove: vi.fn(async () => {}),
  saveSharing: vi.fn(async (sharing: unknown) => ({ ok: true as const, value: sharing })),
}
beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getSignedInFriends).mockResolvedValue(app as never)
})

it('refuses everyone who is not signed in, whatever they send', async () => {
  vi.mocked(getSignedInFriends).mockResolvedValue(null)
  const refused = { ok: false, error: 'signed-out' }
  expect(await readFriendsAction()).toEqual(refused)
  expect(await inviteFriendAction()).toEqual(refused)
  expect(await joinFriendAction('x')).toEqual(refused)
  expect(await removeFriendAction(ID)).toEqual(refused)
  expect(await saveSharingAction({ isPaused: false, items: [] })).toEqual(refused)
  Object.values(app).forEach((use) => expect(use).not.toHaveBeenCalled())
})

it('reads friends and notes where my day is', async () => {
  expect(await readFriendsAction()).toEqual({ ok: true, value: [] })
  expect(app.keepTimeZone).toHaveBeenCalledWith('Asia/Tokyo')
})

it('invites, joins, removes and saves', async () => {
  expect(await inviteFriendAction()).toEqual({
    ok: true,
    value: 'https://hub.example.com/api/friends#code',
  })
  expect(await joinFriendAction('their link')).toEqual({ ok: true, value: { name: 'Ant' } })
  expect(app.join).toHaveBeenCalledWith('their link')
  expect(await removeFriendAction(ID)).toEqual({ ok: true, value: null })
  expect(app.remove).toHaveBeenCalledWith(ID)
  const sharing = { isPaused: true, items: [] }
  expect(await saveSharingAction(sharing)).toEqual({ ok: true, value: sharing })
})

it('refuses odd input before it reaches anything', async () => {
  expect(await joinFriendAction({ not: 'text' })).toEqual({ ok: false, error: 'not-an-invite' })
  expect(await joinFriendAction('x'.repeat(5_001))).toEqual({ ok: false, error: 'not-an-invite' })
  expect(await removeFriendAction('1 or 1=1')).toEqual({ ok: false, error: 'invalid-input' })
  expect(app.join).not.toHaveBeenCalled()
  expect(app.remove).not.toHaveBeenCalled()
})
