import { describe, expect, it } from 'vitest'
import type { FriendBill } from '../domain/money-friend.entity'
import { createMemoryFriendBillRepository } from './money-friend-bill.memory-repository'
import { recordFriendPayment } from './money-record-friend-payment.use-case'

const bill: FriendBill = {
  id: 'f1',
  owedTo: 'me',
  spentOn: '2026-12-10',
  description: 'Hotpot',
  note: null,
  people: [
    { id: 'p1', name: 'Robin', owesCents: 3000, paidCents: 0, position: 0 },
    { id: 'p2', name: 'Sam', owesCents: 3000, paidCents: 0, position: 1 },
  ],
  createdBy: 'me',
  createdAt: new Date(2026, 11, 10),
}

const setup = () => {
  const friends = createMemoryFriendBillRepository([bill])
  const paid = async () => (await friends.findById('f1'))?.people.map(({ paidCents }) => paidCents)
  return { friends, paid, run: recordFriendPayment({ friends }) }
}

const robin = { billId: 'f1', shareId: 'p1' }

describe('recordFriendPayment', () => {
  it('takes part, then all, then too much, and can be undone', async () => {
    const { paid, run } = setup()
    let wasPaidCents = 0
    for (const paidCents of [1000, 3000, 5000, 0]) {
      expect((await run({ ...robin, paidCents, wasPaidCents })).ok).toBe(true)
      expect(await paid()).toEqual([paidCents, 0])
      wasPaidCents = paidCents
    }
  })

  it('counts a payment sent twice once', async () => {
    const { paid, run } = setup()
    const payment = { ...robin, paidCents: 1000, wasPaidCents: 0 }
    await run(payment)
    expect(await run(payment)).toMatchObject({ ok: true, value: { paidCents: 1000 } })
    expect(await paid()).toEqual([1000, 0])
  })

  it('does not write over a payment the other of you just recorded', async () => {
    const { friends, paid, run } = setup()
    await friends.setPaid('f1', 'p1', 2000)
    expect(await run({ ...robin, paidCents: 1000, wasPaidCents: 0 })).toEqual({
      ok: false,
      error: 'changed-meanwhile',
    })
    expect(await paid()).toEqual([2000, 0])
  })

  it('refuses a person or bill that is gone, and amounts that are not cents', async () => {
    const { friends, run } = setup()
    const payment = { ...robin, paidCents: 1000, wasPaidCents: 0 }
    expect(await run({ ...payment, shareId: 'p9' })).toEqual({ ok: false, error: 'not-found' })
    for (const paidCents of [-1, 0.5, Number.NaN]) {
      expect(await run({ ...payment, paidCents })).toEqual({ ok: false, error: 'invalid-input' })
    }
    await friends.softDelete('f1')
    expect(await run(payment)).toEqual({ ok: false, error: 'not-found' })
  })
})
