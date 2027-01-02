import { expect, it } from 'vitest'
import { testFriendRepositories, testNow } from './money-friend.fixture'
import { undoFriendPayment } from './money-undo-friend-payment.use-case'

it('takes a payment back once, and opens what it settled', async () => {
  const { friends, friendBills } = testFriendRepositories()
  await friends.recordPayment(
    {
      id: 'pay',
      friendId: 'mei',
      memberId: 'me',
      direction: 'to-member',
      amountCents: 4000,
      paidOn: '2026-12-11',
      createdAt: testNow,
    },
    { balanceCents: 4000, settles: ['s-brunch', 's-tickets'] },
  )
  const settled = async () =>
    (await friendBills.list()).flatMap(({ shares }) => shares.map(({ settledBy }) => settledBy))
  expect(await settled()).toEqual(['pay', 'pay'])
  const undo = undoFriendPayment({ friends })
  expect(await undo('pay')).toEqual({ ok: true, value: null })
  expect(await settled()).toEqual([null, null])
  expect(await friends.listPayments()).toEqual([])
  expect(await undo('pay')).toEqual({ ok: false, error: 'not-found' })
})
