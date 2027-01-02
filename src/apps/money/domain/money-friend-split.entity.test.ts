import { describe, expect, it } from 'vitest'
import { splitWithFriends, typedFor, type FriendSplit } from './money-friend-split.entity'

const members = ['me', 'partner']
const iPaid = { kind: 'member', id: 'me' } as const
const meiPaid = { kind: 'friend', id: 'mei' } as const
const split = (overrides: Partial<FriendSplit> = {}) =>
  splitWithFriends(
    { amountCents: 6000, present: ['me', 'mei', 'jun'], payer: iPaid, exact: null, ...overrides },
    members,
  )

describe('splitWithFriends', () => {
  it('shares evenly, and each friend owes whoever of you paid', () => {
    expect(split()).toEqual({
      ok: true,
      debts: [
        { friendId: 'mei', memberId: 'me', direction: 'to-member', owesCents: 2000 },
        { friendId: 'jun', memberId: 'me', direction: 'to-member', owesCents: 2000 },
      ],
      betweenYou: null,
    })
  })

  it('odd cents go to whoever paid', () => {
    expect(split({ amountCents: 6001 })).toMatchObject({
      debts: [{ owesCents: 2000 }, { owesCents: 2000 }],
    })
    expect(split({ amountCents: 6002, payer: meiPaid })).toMatchObject({
      debts: [{ owesCents: 2000 }],
    })
  })

  it('shares every cent between the others when whoever paid was not in on it', () => {
    expect(split({ amountCents: 5001, present: ['mei', 'jun'] })).toMatchObject({
      debts: [{ owesCents: 2501 }, { owesCents: 2500 }],
    })
  })

  it('when a friend paid, only the two of you owe, each your own share', () => {
    expect(
      split({ amountCents: 8000, present: ['me', 'partner', 'mei', 'jun'], payer: meiPaid }),
    ).toEqual({
      ok: true,
      debts: [
        { friendId: 'mei', memberId: 'me', direction: 'to-friend', owesCents: 2000 },
        { friendId: 'mei', memberId: 'partner', direction: 'to-friend', owesCents: 2000 },
      ],
      betweenYou: null,
    })
  })

  it('tells apart what is between the two of you when one of you paid', () => {
    expect(split({ amountCents: 9000, present: ['me', 'partner', 'mei'] })).toMatchObject({
      debts: [{ friendId: 'mei', owesCents: 3000 }],
      betweenYou: { memberId: 'partner', owesCents: 3000 },
    })
  })

  it('takes exact amounts, and the rest is whoever paid’s own', () => {
    expect(split({ exact: { mei: 2338, jun: 2878 } })).toMatchObject({
      debts: [{ owesCents: 2338 }, { owesCents: 2878 }],
    })
    expect(split({ exact: { mei: 6000, jun: 0 } })).toMatchObject({
      debts: [{ friendId: 'mei', owesCents: 6000 }],
    })
  })

  it('does not need the other of you’s exact part, which is not kept here', () => {
    const present = ['me', 'partner', 'mei']
    expect(split({ present, exact: { mei: 2000 } })).toMatchObject({
      ok: true,
      debts: [{ owesCents: 2000 }],
      betweenYou: { memberId: 'partner', owesCents: null },
    })
  })

  it.each([
    ['too much', { exact: { mei: 4000, jun: 3000 } }, 'These add up to $70.00, more than $60.00.'],
    ['a gap', { exact: { mei: 4000 } }, 'Enter what everyone owes, or 0.'],
    [
      'something left that nobody has',
      { present: ['mei', 'jun'], exact: { mei: 4000, jun: 1000 } },
      'These add up to $50.00, not $60.00.',
    ],
    ['nobody in', { present: [] }, 'Pick who was in on it.'],
    [
      'a bill nobody owes anything for, which would be on no screen',
      { exact: { mei: 0, jun: 0 } },
      'Nobody owes anything for this, so there is nothing to keep.',
    ],
    ['only the one who paid', { present: ['me'] }, 'Pick a friend who was in on it.'],
    [
      'a friend’s bill that neither of you was in on',
      { present: ['mei', 'jun'], payer: meiPaid },
      'Pick which of you was in on it.',
    ],
  ])('refuses %s', (_, overrides, message) => {
    expect(split(overrides)).toEqual({ ok: false, message })
  })
})

describe('typedFor', () => {
  it('asks only for the shares that are kept', () => {
    const present = ['me', 'partner', 'mei', 'jun']
    expect(typedFor({ present, payer: iPaid }, members)).toEqual(['partner', 'mei', 'jun'])
    expect(typedFor({ present, payer: meiPaid }, members)).toEqual(['me', 'partner'])
  })
})
