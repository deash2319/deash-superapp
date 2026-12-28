import { describe, expect, it } from 'vitest'
import type { FriendBill } from '../domain/money-friend.entity'
import { createMemoryFriendBillRepository } from './money-friend-bill.memory-repository'

const bill: FriendBill = {
  id: 'f1',
  owedTo: 'me',
  spentOn: '2026-12-10',
  description: 'Hotpot',
  note: null,
  people: [
    { id: 'p1', name: 'Robin', owesCents: 3000, paidCents: 0, position: 0 },
    { id: 'p2', name: 'Sam', owesCents: 3000, paidCents: 500, position: 1 },
  ],
  createdBy: 'me',
  createdAt: new Date(2026, 11, 10),
}

describe('createMemoryFriendBillRepository', () => {
  it('adds, replaces and hides deleted bills', async () => {
    const friends = createMemoryFriendBillRepository()
    await friends.save(bill)
    await friends.save({ ...bill, description: 'Steamboat' })
    expect((await friends.list()).map(({ description }) => description)).toEqual(['Steamboat'])
    await friends.softDelete('f1')
    expect(await friends.list()).toEqual([])
    expect(await friends.findById('f1')).toBeNull()
  })

  it('sets one friend’s payment and nothing else', async () => {
    const friends = createMemoryFriendBillRepository([bill])
    await friends.setPaid('f1', 'p1', 1000)
    await friends.setPaid('gone', 'p2', 9999)
    expect((await friends.findById('f1'))?.people.map(({ paidCents }) => paidCents)).toEqual([
      1000, 500,
    ])
  })
})
