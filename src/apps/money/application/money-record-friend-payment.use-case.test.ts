import { describe, expect, it } from 'vitest'
import { friendsOverview } from '../domain/money-friend.entity'
import { testFriendRepositories, testNow, testPeople } from './money-friend.fixture'
import {
  recordFriendPayment,
  type FriendPaymentInput,
} from './money-record-friend-payment.use-case'
import { undoFriendPayment } from './money-undo-friend-payment.use-case'

const setup = () => {
  const { friends, friendBills } = testFriendRepositories()
  const mei = async () => {
    const overview = friendsOverview(
      {
        friends: await friends.listFriends(),
        groups: [],
        bills: await friendBills.list(),
        payments: await friends.listPayments(),
      },
      { meId: 'me', partnerId: 'partner' },
    )
    return overview.accounts.find(({ friend }) => friend.id === 'mei')
  }
  return {
    friends,
    friendBills,
    mei,
    run: recordFriendPayment({ people: testPeople, friends, now: () => testNow }),
    undo: undoFriendPayment({ friends }),
  }
}

/** Mei pays the $40 that is left between them. */
const all: FriendPaymentInput = {
  id: 'pay',
  friendId: 'mei',
  memberId: 'me',
  amountCents: 4000,
  paidOn: '2026-12-12',
  balanceCents: 4000,
  settles: ['s-tickets', 's-brunch'],
}
const part: FriendPaymentInput = { ...all, amountCents: 1000, settles: [] }

describe('recordFriendPayment', () => {
  it('a whole payment settles every entry that was on the screen, in both directions', async () => {
    const { run, mei } = setup()
    expect(await run(all)).toMatchObject({ ok: true, value: { direction: 'to-member' } })
    expect(await mei()).toMatchObject({ netCents: 0, open: [], payments: [{ settled: [{}, {}] }] })
  })

  it('a part payment settles none, and undoing it brings back the whole', async () => {
    const { run, mei, undo } = setup()
    expect((await run(part)).ok).toBe(true)
    expect(await mei()).toMatchObject({ netCents: 3000, adjustmentCents: -1000 })
    expect(await undo('pay')).toEqual({ ok: true, value: null })
    expect(await mei()).toMatchObject({ netCents: 4000, adjustmentCents: 0, payments: [] })
  })

  it('Undo of a whole payment frees what it settled', async () => {
    const { run, mei, undo } = setup()
    await run(all)
    await undo('pay')
    expect((await mei())?.open).toHaveLength(2)
    expect(await undo('pay')).toEqual({ ok: false, error: 'not-found' })
  })

  it('goes the other way when you are the one who owes', async () => {
    const { run, mei, friendBills } = setup()
    await friendBills.softDelete('tickets')
    const mine = { ...all, amountCents: 2000, balanceCents: -2000, settles: ['s-brunch'] }
    expect(await run(mine)).toMatchObject({ ok: true, value: { direction: 'to-friend' } })
    expect(await mei()).toMatchObject({ netCents: 0, open: [] })
  })

  it('counts a payment sent twice once', async () => {
    const { run, mei } = setup()
    await run(part)
    expect((await run(part)).ok).toBe(true)
    expect(await mei()).toMatchObject({ netCents: 3000 })
  })

  it('does not say that another amount is saved under the same id, or an undone payment', async () => {
    const { run, mei, undo } = setup()
    const changed = { ok: false, error: 'changed-meanwhile' }
    await run(part)
    expect(await run({ ...part, amountCents: 2000 })).toEqual(changed)
    await undo('pay')
    expect(await run(part)).toEqual(changed)
    expect(await mei()).toMatchObject({ netCents: 4000 })
  })

  it('records nothing when a bill changed since the screen was read', async () => {
    const { run, mei, friendBills } = setup()
    const tickets = await friendBills.findById('tickets')
    if (!tickets) throw new Error('no tickets')
    const shares = tickets.shares.map((share) => ({ ...share, owesCents: 7000 }))
    await friendBills.save({ ...tickets, shares })
    const changed = { ok: false, error: 'changed-meanwhile' }
    expect(await run(all)).toEqual(changed)
    expect(
      await run({ ...all, settles: ['s-tickets'], balanceCents: 5000, amountCents: 5000 }),
    ).toEqual(changed)
    expect(await mei()).toMatchObject({ netCents: 5000, payments: [] })
  })

  it('settles entries that cancel out with no money', async () => {
    const { run, friendBills, mei } = setup()
    const tickets = await friendBills.findById('tickets')
    if (!tickets) throw new Error('no tickets')
    const shares = tickets.shares.map((share) => ({ ...share, owesCents: 2000 }))
    await friendBills.save({ ...tickets, shares })
    expect((await run({ ...all, amountCents: 0, balanceCents: 0 })).ok).toBe(true)
    expect(await mei()).toMatchObject({ netCents: 0, open: [] })
  })

  it('refuses what cannot be right', async () => {
    const { run } = setup()
    const invalid = { ok: false, error: 'invalid-input' }
    expect(await run({ ...part, amountCents: 0 })).toEqual(invalid)
    expect(await run({ ...part, amountCents: -1 })).toEqual(invalid)
    expect(await run({ ...part, amountCents: 0.5 })).toEqual(invalid)
    expect(await run({ ...part, paidOn: 'today' })).toEqual(invalid)
    expect(await run({ ...part, memberId: 'mei' })).toEqual(invalid)
    expect(await run({ ...all, amountCents: 1000 })).toEqual(invalid)
    expect(await run({ ...part, friendId: 'nobody' })).toEqual({ ok: false, error: 'not-found' })
  })
})
