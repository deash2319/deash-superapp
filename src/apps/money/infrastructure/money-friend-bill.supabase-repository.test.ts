import { describe, expect, it } from 'vitest'
import type { FriendBill } from '../domain/money-friend.entity'
import { createSupabaseFriendBillRepository } from './money-friend-bill.supabase-repository'
import { fakeDb, HOUSEHOLD, ME, NOW, PARTNER } from './money-test-rows.fixture'

const BILLS = 'money.friend_bills'
const SHARES = 'money.friend_shares'

const bill: FriendBill = {
  id: 'f1',
  owedTo: PARTNER,
  spentOn: '2026-12-02',
  description: 'Hotpot',
  note: null,
  people: [
    { id: 'p1', name: 'Robin', owesCents: 3000, paidCents: 1000, position: 0 },
    { id: 'p2', name: 'Sam', owesCents: 3000, paidCents: 0, position: 1 },
  ],
  createdBy: ME,
  createdAt: NOW,
}

const setup = () => {
  const fake = fakeDb()
  return { ...fake, friends: createSupabaseFriendBillRepository(fake.db) }
}

describe('Supabase friend bills', () => {
  it('saves a bill with its people, then reads it back the same', async () => {
    const { friends, rows } = setup()
    await friends.save(bill)
    expect(await friends.list()).toEqual([bill])
    expect(await friends.findById('f1')).toEqual(bill)
    expect(rows(SHARES)[0]).toMatchObject({ household_id: HOUSEHOLD, created_by: ME })
  })

  it('on edit, removes dropped people, changes kept ones and adds new ones', async () => {
    const { friends, rows } = setup()
    await friends.save(bill)
    await friends.save({
      ...bill,
      description: 'Steamboat',
      people: [
        { id: 'p2', name: 'Samuel', owesCents: 2000, paidCents: 0, position: 0 },
        { id: 'p3', name: 'Kit', owesCents: 4000, paidCents: 0, position: 1 },
      ],
    })
    const byId = Object.fromEntries(rows(SHARES).map((row) => [row.id, row]))
    expect(byId.p1).toMatchObject({ is_deleted: true, deleted_by: ME, paid_cents: 1000 })
    expect(byId.p2).toMatchObject({ name: 'Samuel', owes_cents: 2000, position: 0 })
    expect(byId.p3).toMatchObject({ name: 'Kit', bill_id: 'f1' })
    expect((await friends.findById('f1'))?.people.map(({ id }) => id)).toEqual(['p2', 'p3'])
  })

  it('finishes a save that stopped half way when it is sent again', async () => {
    const { failNext, friends, rows } = setup()
    failNext('insert', SHARES)
    await expect(friends.save(bill)).rejects.toThrow('add friends to a bill failed')
    expect((await friends.findById('f1'))?.people).toEqual([])
    await friends.save(bill)
    expect(await friends.list()).toEqual([bill])
    expect(rows(BILLS)).toHaveLength(1)
  })

  it('sets what one friend has paid, and only that', async () => {
    const { friends } = setup()
    await friends.save(bill)
    await friends.setPaid('f1', 'p2', 1550)
    await friends.setPaid('another bill', 'p1', 9999)
    expect((await friends.findById('f1'))?.people.map(({ paidCents }) => paidCents)).toEqual([
      1000, 1550,
    ])
  })

  it('soft-deletes a bill and its people', async () => {
    const { friends, rows } = setup()
    await friends.save(bill)
    await friends.softDelete('f1')
    expect(rows(BILLS)[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
    expect(rows(SHARES).every((row) => row.is_deleted === true)).toBe(true)
    expect(await friends.list()).toEqual([])
    expect(await friends.findById('f1')).toBeNull()
  })
})
