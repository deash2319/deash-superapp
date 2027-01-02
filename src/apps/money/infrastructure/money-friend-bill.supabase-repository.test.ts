import { describe, expect, it } from 'vitest'
import type { FriendBill, FriendShare } from '../domain/money-friend.entity'
import { createSupabaseFriendBillRepository } from './money-friend-bill.supabase-repository'
import {
  fakeDb,
  HOUSEHOLD,
  ME,
  NOW,
  PARTNER,
  withFriendBillFunction,
} from './money-test-rows.fixture'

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
  scanId: null,
  createdBy: ME,
  createdAt: NOW,
}

const setup = () => {
  const fake = fakeDb()
  withFriendBillFunction(fake)
  return { ...fake, bills: createSupabaseFriendBillRepository(fake.db) }
}

describe('Supabase friend bills', () => {
  it('saves a bill with its shares in one call, then reads it back the same', async () => {
    const { bills, rows } = setup()
    expect(await bills.save(bill)).toBe('saved')
    expect(await bills.list()).toEqual([bill])
    expect(await bills.findById('f1')).toEqual(bill)
    expect(rows(BILLS)[0]).toMatchObject({ household_id: HOUSEHOLD, owed_to: PARTNER })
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

  it('an edit drops, changes and adds shares, and leaves what settled one', async () => {
    const { bills, rows } = setup()
    await bills.save(bill)
    Object.assign(rows(SHARES)[1] ?? {}, { settled_by: 'pay' })
    await bills.save({
      ...bill,
      shares: [{ ...share('s2', 'sam', 0), owesCents: 2000 }, share('s3', 'kit', 1)],
    })
    expect((await bills.findById('f1'))?.shares).toMatchObject([
      { id: 's2', owesCents: 2000, settledBy: 'pay' },
      { id: 's3', friendId: 'kit' },
    ])
  })

  it('reads a bill from before friends were saved, which has no amount', async () => {
    const { bills, rows } = setup()
    await bills.save(bill)
    Object.assign(rows(BILLS)[0] ?? {}, { amount_cents: null, present: null })
    expect(await bills.list()).toEqual([{ ...bill, amountCents: null, present: null }])
  })

  it('throws when the database refuses, and says when the bill is gone', async () => {
    const { bills } = setup()
    await bills.save(bill)
    await bills.softDelete('f1')
    expect(await bills.save(bill)).toBe('not-found')
    const without = createSupabaseFriendBillRepository(fakeDb().db)
    await expect(without.save(bill)).rejects.toThrow('save a friends’ bill failed')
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
