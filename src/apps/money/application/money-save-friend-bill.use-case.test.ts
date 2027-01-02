import { describe, expect, it } from 'vitest'
import { testFriendRepositories, testNow, testPeople } from './money-friend.fixture'
import { saveFriendBill, type FriendBillDraft } from './money-save-friend-bill.use-case'

const setup = () => {
  const repositories = testFriendRepositories()
  let next = 0
  const run = saveFriendBill({
    people: testPeople,
    ...repositories,
    newId: () => `new-${(next += 1)}`,
    now: () => testNow,
  })
  const find = (id: string) => repositories.friendBills.findById(id)
  return { ...repositories, run, find }
}

const draft = (overrides: Partial<FriendBillDraft> = {}): FriendBillDraft => ({
  id: 'hotpot',
  isNew: true,
  spentOn: '2026-12-10',
  description: '  Hotpot   dinner ',
  note: null,
  amountCents: 9000,
  present: ['me', 'mei', 'jun'],
  payer: { kind: 'member', id: 'me' },
  exact: null,
  newFriends: [],
  seen: null,
  ...overrides,
})
const invalid = { ok: false, error: 'invalid-input' }

describe('saveFriendBill', () => {
  it('works out what each friend owes, whatever the form showed', async () => {
    const { run, find } = setup()
    expect((await run(draft())).ok).toBe(true)
    expect(await find('hotpot')).toMatchObject({
      description: 'Hotpot dinner',
      amountCents: 9000,
      present: ['me', 'mei', 'jun'],
      createdBy: 'me',
      shares: [
        { friendId: 'mei', memberId: 'me', direction: 'to-member', owesCents: 3000 },
        { friendId: 'jun', owesCents: 3000 },
      ],
    })
  })

  it('keeps only your own share of a bill a friend paid', async () => {
    const { run, find } = setup()
    await run(draft({ payer: { kind: 'friend', id: 'mei' } }))
    expect((await find('hotpot'))?.shares).toMatchObject([
      { friendId: 'mei', memberId: 'me', direction: 'to-friend', owesCents: 3000 },
    ])
  })

  it('saves new friends typed on the bill, once, each with a colour of their own', async () => {
    const { run, friends } = setup()
    const typed = draft({
      present: ['me', 'mei', 'kai'],
      newFriends: [{ id: 'kai', name: ' Kai ' }],
    })
    expect((await run(typed)).ok).toBe(true)
    expect((await run(typed)).ok).toBe(true)
    const kai = (await friends.listFriends()).filter(({ name }) => name === 'Kai')
    expect(kai).toMatchObject([{ id: 'kai', colour: 2, isRemoved: false }])
  })

  it('sending it again adds nothing twice', async () => {
    const { run, friendBills, find } = setup()
    await run(draft())
    const first = await find('hotpot')
    await run(draft())
    expect(await friendBills.list()).toHaveLength(3)
    expect(await find('hotpot')).toEqual(first)
  })

  it('an edit keeps what is settled settled, and the share it was', async () => {
    const { run, friends, find } = setup()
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
    const edit = draft({ id: 'tickets', isNew: false, present: ['me', 'mei'], amountCents: 14_000 })
    expect((await run(edit)).ok).toBe(true)
    expect((await find('tickets'))?.shares).toMatchObject([
      { id: 's-tickets', owesCents: 7000, settledBy: 'pay' },
    ])
  })

  it('never writes over what the other of you changed meanwhile', async () => {
    const { run, find } = setup()
    const seen = await find('tickets')
    const change = draft({ id: 'tickets', isNew: false, present: ['me', 'mei'], seen })
    expect((await run({ ...change, amountCents: 14_000 })).ok).toBe(true)
    // The same save again, after its answer got lost, is fine.
    expect((await run({ ...change, amountCents: 14_000 })).ok).toBe(true)
    expect(await run({ ...change, amountCents: 16_000 })).toEqual({
      ok: false,
      error: 'changed-meanwhile',
    })
    expect(await find('tickets')).toMatchObject({ amountCents: 14_000 })
  })

  it('turns a bill round when it turns out that the friend had paid', async () => {
    const { run, find } = setup()
    const payer = { kind: 'friend', id: 'mei' } as const
    await run(draft({ id: 'tickets', isNew: false, present: ['me', 'mei'], payer }))
    expect((await find('tickets'))?.shares).toMatchObject([
      { id: 's-tickets', memberId: 'me', direction: 'to-friend', owesCents: 4500 },
    ])
  })

  it('refuses what cannot be right', async () => {
    const { run } = setup()
    expect(await run(draft({ description: ' ' }))).toEqual(invalid)
    expect(await run(draft({ spentOn: 'soon' }))).toEqual(invalid)
    expect(await run(draft({ amountCents: 0 }))).toEqual(invalid)
    expect(await run(draft({ amountCents: 10.5 }))).toEqual(invalid)
    expect(await run(draft({ present: ['me', 'nobody'] }))).toEqual(invalid)
    expect(await run(draft({ present: ['me', 'mei', 'mei'] }))).toEqual(invalid)
    expect(await run(draft({ payer: { kind: 'member', id: 'mei' } }))).toEqual(invalid)
    expect(await run(draft({ payer: { kind: 'friend', id: 'stranger' } }))).toEqual(invalid)
    expect(await run(draft({ exact: { mei: 9000, jun: 9000 } }))).toEqual(invalid)
    expect(await run(draft({ newFriends: [{ id: 'x', name: ' ' }] }))).toEqual(invalid)
    expect(await run(draft({ id: 'gone', isNew: false }))).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
