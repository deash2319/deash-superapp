import { describe, expect, it } from 'vitest'
import {
  friendsOverview,
  hasFriendNamed,
  isSameFriendBill,
  nextFriendColour,
  type Friend,
  type FriendBill,
  type FriendPayment,
  type FriendShare,
} from './money-friend.entity'

const day = (date: number) => new Date(2026, 11, date)
const friend = (id: string, overrides: Partial<Friend> = {}): Friend => ({
  id,
  name: id,
  colour: 0,
  paynowName: null,
  isRemoved: false,
  createdAt: day(1),
  ...overrides,
})
const share = (
  friendId: string,
  cents: number,
  overrides: Partial<FriendShare> = {},
): FriendShare => ({
  id: `${friendId}-${cents}`,
  friendId,
  memberId: 'me',
  direction: 'to-member',
  owesCents: cents,
  settledBy: null,
  position: 0,
  ...overrides,
})
const bill = (id: string, date: number, ...shares: FriendShare[]): FriendBill => ({
  id,
  payer: { kind: 'member', id: 'me' },
  spentOn: `2026-12-${String(date).padStart(2, '0')}`,
  description: id,
  note: null,
  amountCents: 10_000,
  present: null,
  shares,
  scanId: null,
  createdBy: 'me',
  createdAt: day(date),
})
const payment = (
  friendId: string,
  cents: number,
  overrides: Partial<FriendPayment> = {},
): FriendPayment => ({
  id: `paid-${cents}`,
  friendId,
  memberId: 'me',
  direction: 'to-member',
  amountCents: cents,
  paidOn: '2026-12-20',
  createdAt: day(20),
  ...overrides,
})

const both = { meId: 'me', partnerId: 'partner' }
const look = (bills: FriendBill[], payments: FriendPayment[] = [], friends = [friend('Mei')]) =>
  friendsOverview({ friends, groups: [], bills, payments }, both)
const mei = (bills: FriendBill[], payments: FriendPayment[] = []) => {
  const [account] = look(bills, payments).accounts
  if (!account) throw new Error('no account')
  return account
}

describe('friendsOverview', () => {
  it('nets off what each of you paid, and keeps every bill as its own entry, newest first', () => {
    const account = mei([
      bill('Tickets', 8, share('Mei', 6000)),
      bill('Brunch', 10, share('Mei', 2000, { direction: 'to-friend' })),
      bill('Hotpot', 12, share('Mei', 2338)),
    ])
    expect(account.netCents).toBe(6338)
    expect(account.open.map(({ bill: { description }, cents }) => [description, cents])).toEqual([
      ['Hotpot', 2338],
      ['Brunch', -2000],
      ['Tickets', 6000],
    ])
    expect(account.adjustmentCents).toBe(0)
  })

  it('a whole payment leaves nothing open, and says how many entries it settled', () => {
    const settled = { settledBy: 'paid-4100' }
    const account = mei(
      [
        bill('Tickets', 8, share('Mei', 6100, settled)),
        bill('Brunch', 9, share('Mei', 2000, { direction: 'to-friend', ...settled })),
      ],
      [payment('Mei', 4100)],
    )
    expect(account).toMatchObject({ netCents: 0, open: [], adjustmentCents: 0 })
    expect(account.payments[0]?.settled.map(({ bill: { description } }) => description)).toEqual([
      'Brunch',
      'Tickets',
    ])
  })

  it('a part payment settles nothing, and shows as an adjustment that makes the list add up', () => {
    const account = mei([bill('Tickets', 8, share('Mei', 6000))], [payment('Mei', 1000)])
    expect(account).toMatchObject({ netCents: 5000, adjustmentCents: -1000 })
    expect(account.open).toHaveLength(1)
  })

  it('a settled bill that is changed or deleted later stays settled, and the rest is an adjustment', () => {
    const paid = payment('Mei', 6000)
    const changed = bill('Tickets', 8, share('Mei', 7000, { settledBy: paid.id }))
    expect(mei([changed], [paid])).toMatchObject({
      netCents: 1000,
      open: [],
      adjustmentCents: 1000,
    })
    expect(mei([], [paid])).toMatchObject({ netCents: -6000, adjustmentCents: -6000 })
  })

  it('a payment you made to a friend brings back what you owe', () => {
    const owed = bill('Brunch', 8, share('Mei', 2000, { direction: 'to-friend' }))
    expect(mei([owed], [payment('Mei', 2000, { direction: 'to-friend' })]).netCents).toBe(0)
  })

  it('adds up what comes and what goes apart, and never mixes in the other person’s', () => {
    const overview = look(
      [
        bill('Hotpot', 8, share('Mei', 9216), share('Ash friend', 1400, { memberId: 'partner' })),
        bill('Lunch', 9, share('Kai', 1500, { direction: 'to-friend' })),
      ],
      [],
      [friend('Kai'), friend('Ash friend'), friend('Mei')],
    )
    expect(overview).toMatchObject({ toComeCents: 9216, toPayCents: 1500, partnerNetCents: 1400 })
    // Whoever has something open comes first, then by name.
    expect(overview.accounts.map(({ friend: { name } }) => name)).toEqual([
      'Kai',
      'Mei',
      'Ash friend',
    ])
    expect(overview.partnerAccounts[0]?.friend.name).toBe('Ash friend')
  })

  it('hides a removed friend and what they owe, but still knows their name', () => {
    const gone = friend('Mei', { isRemoved: true })
    const overview = friendsOverview(
      {
        friends: [gone, friend('Kai')],
        groups: [
          { id: 'g', name: 'Crew', icon: '💃', friendIds: ['Mei', 'Kai'], createdAt: day(1) },
        ],
        bills: [bill('Hotpot', 8, share('Mei', 1000))],
        payments: [],
      },
      both,
    )
    expect(overview.accounts.map(({ friend: { name } }) => name)).toEqual(['Kai'])
    expect(overview.toComeCents).toBe(0)
    expect(overview.friends).toContainEqual(gone)
    expect(overview.groups[0]?.friendIds).toEqual(['Kai'])
  })
})

describe('isSameFriendBill', () => {
  const tickets = bill('Tickets', 8, share('Mei', 6000))
  it('compares what people typed, not what settled it', () => {
    const settled = bill('Tickets', 8, share('Mei', 6000, { settledBy: 'pay' }))
    expect(isSameFriendBill(tickets, settled)).toBe(true)
    expect(isSameFriendBill(tickets, { ...tickets, note: 'Row 5' })).toBe(false)
    expect(isSameFriendBill(tickets, bill('Tickets', 8, share('Mei', 7000)))).toBe(false)
  })
})

describe('hasFriendNamed', () => {
  it('finds the same name however it is typed, but not a removed friend or the one being edited', () => {
    const friends = [friend('Mei'), friend('Kai', { isRemoved: true })]
    expect(hasFriendNamed(friends, ' mei ')).toBe(true)
    expect(hasFriendNamed(friends, 'mei', 'Mei')).toBe(false)
    expect(hasFriendNamed(friends, 'Kai')).toBe(false)
  })
})

describe('nextFriendColour', () => {
  it('gives the colour fewest friends have', () => {
    expect(nextFriendColour([])).toBe(0)
    expect(nextFriendColour([{ colour: 0 }, { colour: 1 }])).toBe(2)
    expect(nextFriendColour([0, 1, 2, 3, 4, 5, 0].map((colour) => ({ colour })))).toBe(1)
  })
})
