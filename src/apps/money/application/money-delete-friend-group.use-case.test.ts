import { expect, it } from 'vitest'
import { deleteFriendGroup } from './money-delete-friend-group.use-case'
import { testFriendRepositories, testNow } from './money-friend.fixture'

it('removes a group and leaves the friends', async () => {
  const { friends } = testFriendRepositories()
  await friends.saveGroup({
    id: 'crew',
    name: 'Dance crew',
    icon: '💃',
    friendIds: ['mei'],
    createdAt: testNow,
  })
  const remove = deleteFriendGroup({ friends })
  expect(await remove('crew')).toEqual({ ok: true, value: null })
  expect(await friends.listGroups()).toEqual([])
  expect(await friends.listFriends()).toHaveLength(2)
  expect(await remove('crew')).toEqual({ ok: false, error: 'not-found' })
})
