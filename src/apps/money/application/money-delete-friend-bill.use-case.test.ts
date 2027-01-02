import { expect, it } from 'vitest'
import { deleteFriendBill } from './money-delete-friend-bill.use-case'
import { testFriendRepositories } from './money-friend.fixture'

it('removes a bill once', async () => {
  const { friendBills } = testFriendRepositories()
  const run = deleteFriendBill({ friendBills })
  expect(await run('brunch')).toEqual({ ok: true, value: null })
  expect((await friendBills.list()).map(({ id }) => id)).toEqual(['tickets'])
  expect(await run('brunch')).toEqual({ ok: false, error: 'not-found' })
})
