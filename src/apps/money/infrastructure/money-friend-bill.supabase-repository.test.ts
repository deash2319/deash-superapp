import { describe, expect, it } from 'vitest'
import type { FriendBill, FriendShare } from '../domain/money-friend.entity'
import { createSupabaseFriendBillRepository } from './money-friend-bill.supabase-repository'
import { fakeDb, HOUSEHOLD, live, ME, NOW, PARTNER } from './money-test-rows.fixture'

const BILLS = 'money.friend_bills'
const SHARES = 'money.friend_shares'

const share = (id: string, friendId: string, position: number): FriendShare => ({
  id,
  friendId,
  memberId: PARTNER,
  direction: 'to-member',
  owesCents: 3000,
  settledBy: null,
  position,
})

const bill: FriendBill = {
  id: 'f1',
  payer: { kind: 'member', id: PARTNER },
  spentOn: '2026-12-02',
  description: 'Hotpot',
  note: null,
  amountCents: 9000,
  present: [PARTNER, 'robin', 'sam'],
  shares: [share('s1', 'robin', 0), share('s2', 'sam', 1)],
  createdBy: ME,
  createdAt: NOW,
}

const setup = () => {
  const fake = fakeDb({
    'money.friends': ['robin', 'sam', 'kit'].map((id) => ({ ...live, id, name: `Name of ${id}` })),
  })
  return { ...fake, bills: createSupabaseFriendBillRepository(fake.db) }
}

describe('Supabase friend bills', () => {
  it('saves a bill with its shares, then reads it back the same', async () => {
    const { bills, rows } = setup()
    await bills.save(bill)
    expect(await bills.list()).toEqual([bill])
    expect(await bills.findById('f1')).toEqual(bill)
    expect(rows(SHARES)[0]).toMatchObject({
      household_id: HOUSEHOLD,
      created_by: ME,
      name: 'Name of robin',
    })
  })

  it('keeps a bill a friend paid, which neither of you did', async () => {
    const { bills, rows } = setup()
    const theirs: FriendBill = {
      ...bill,
      payer: { kind: 'friend', id: 'robin' },
      shares: [{ ...share('s1', 'robin', 0), memberId: ME, direction: 'to-friend' }],
    }
    await bills.save(theirs)
    expect(rows(BILLS)[0]).toMatchObject({ owed_to: null, paid_by_friend: 'robin' })
    expect(await bills.findById('f1')).toEqual(theirs)
  })

  it('on edit, removes dropped friends, changes kept ones and adds new ones', async () => {
    const { bills, rows } = setup()
    await bills.save(bill)
    Object.assign(rows(SHARES)[1] ?? {}, { settled_by: 'pay' })
    await bills.save({
      ...bill,
      shares: [{ ...share('s2', 'sam', 0), owesCents: 2000 }, share('s3', 'kit', 1)],
    })
    const byId = Object.fromEntries(rows(SHARES).map((row) => [row.id, row]))
    expect(byId.s1).toMatchObject({ is_deleted: true, deleted_by: ME })
    // Only a payment settles, so an edit never writes over one that came meanwhile.
    expect(byId.s2).toMatchObject({ owes_cents: 2000, position: 0, settled_by: 'pay' })
    expect(byId.s3).toMatchObject({ friend_id: 'kit', bill_id: 'f1' })
    expect((await bills.findById('f1'))?.shares.map(({ id }) => id)).toEqual(['s2', 's3'])
  })

  it('reads a bill from before friends were saved, which has no amount', async () => {
    const { bills, rows } = setup()
    await bills.save(bill)
    Object.assign(rows(BILLS)[0] ?? {}, { amount_cents: null, present: null })
    expect(await bills.list()).toEqual([{ ...bill, amountCents: null, present: null }])
  })

  it('finishes a save that stopped half way when it is sent again', async () => {
    const { bills, failNext, rows } = setup()
    failNext('insert', SHARES)
    await expect(bills.save(bill)).rejects.toThrow('add what is owed for a bill failed')
    expect((await bills.findById('f1'))?.shares).toEqual([])
    await bills.save(bill)
    expect(await bills.list()).toEqual([bill])
    expect(rows(BILLS)).toHaveLength(1)
  })

  it('soft-deletes a bill and what is owed for it', async () => {
    const { bills, rows } = setup()
    await bills.save(bill)
    await bills.softDelete('f1')
    expect(rows(BILLS)[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
    expect(rows(SHARES).every((row) => row.is_deleted === true)).toBe(true)
    expect(await bills.list()).toEqual([])
    expect(await bills.findById('f1')).toBeNull()
  })
})
