import { expect, it } from 'vitest'
import { deleteFriendBill } from './money-delete-friend-bill.use-case'
import { testFriendRepositories } from './money-friend.fixture'
import { createMemoryScanRepository } from './money-scan.memory-repository'
import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'

it('removes a bill once', async () => {
  const { friendBills } = testFriendRepositories()
  const expenses = createMemorySharedExpenseRepository()
  const scans = createMemoryScanRepository([], { expenses, friendBills })
  const run = deleteFriendBill({ friendBills, scans })
  expect(await run('brunch')).toEqual({ ok: true, value: null })
  expect((await friendBills.list()).map(({ id }) => id)).toEqual(['tickets'])
  expect(await run('brunch')).toEqual({ ok: false, error: 'not-found' })
})
