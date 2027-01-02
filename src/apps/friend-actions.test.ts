import { expect, it, vi } from 'vitest'
import { getSignedInFriends } from './fitness'
import { previewFriendCardAction } from './friend-actions'
import { loadFriendFood } from './friend-card'

vi.mock('./fitness', () => ({ getSignedInFriends: vi.fn() }))
vi.mock('./friend-card', () => ({ loadFriendFood: vi.fn() }))

it('previews my card with Macros’ day in it, and nothing signed out', async () => {
  const card = { fc: 1, name: 'Deon', app: 'Our Hub', away: true }
  const previewCard = vi.fn(async () => card)
  vi.mocked(getSignedInFriends).mockResolvedValueOnce({ previewCard } as never)
  expect(await previewFriendCardAction()).toEqual(card)
  expect(previewCard).toHaveBeenCalledWith(loadFriendFood)
  vi.mocked(getSignedInFriends).mockResolvedValueOnce(null)
  expect(await previewFriendCardAction()).toBeNull()
})
