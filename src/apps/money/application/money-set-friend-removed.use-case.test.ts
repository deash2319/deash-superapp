import { expect, it } from 'vitest'
import { testFriendRepositories } from './money-friend.fixture'
import { setFriendRemoved } from './money-set-friend-removed.use-case'

it('hides a friend, and brings them back', async () => {
  const { friends } = testFriendRepositories()
  const run = setFriendRemoved({ friends })
  const isRemoved = async () =>
    (await friends.listFriends()).find(({ id }) => id === 'mei')?.isRemoved
  expect(await run('mei', true)).toEqual({ ok: true, value: null })
  expect(await isRemoved()).toBe(true)
  await run('mei', false)
  expect(await isRemoved()).toBe(false)
  expect(await run('gone', true)).toEqual({ ok: false, error: 'not-found' })
})
