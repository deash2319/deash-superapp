import { describe, expect, it } from 'vitest'
import {
  isOnlyTheTwoOfYou,
  isSameScan,
  itemsForTwo,
  scanParts,
  scanShares,
  type ScanBill,
  type ScanItem,
} from './money-scan.entity'

const members = ['me', 'ash']
const item = (name: string, amountCents: number, ...had: string[]): ScanItem => ({
  id: name,
  name,
  amountCents,
  had,
  position: 0,
})
const steamboat = (overrides: Partial<ScanBill> = {}): ScanBill => ({
  payer: { kind: 'member', id: 'me' },
  servicePercent: 10,
  gstPercent: 9,
  present: ['me', 'ash', 'mei', 'jun'],
  items: [
    item('Steamboat set', 4800, 'me', 'ash', 'mei', 'jun'),
    item('Prawn paste', 1500, 'me', 'mei'),
    item('Beer', 1200, 'jun'),
  ],
  ...overrides,
})
const sharesOf = (bill: ScanBill) => Object.fromEntries(scanShares(bill).shares)
const plain = { servicePercent: 0, gstPercent: 0 }

describe('scanShares', () => {
  it('works out the design’s receipt to the cent', () => {
    expect(scanShares(steamboat()).totalCents).toBe(8993)
    expect(sharesOf(steamboat())).toEqual({ me: 2338, ash: 1439, mei: 2338, jun: 2878 })
  })

  it('gives the odd cents to whoever paid, a friend too', () => {
    const three = {
      ...plain,
      present: ['me', 'mei', 'jun'],
      items: [item('Cake', 1000, 'me', 'mei', 'jun')],
    }
    expect(sharesOf(steamboat(three))).toEqual({ me: 334, mei: 333, jun: 333 })
    expect(sharesOf(steamboat({ ...three, payer: { kind: 'friend', id: 'jun' } }))).toEqual({
      me: 333,
      mei: 333,
      jun: 334,
    })
  })

  it('shares every cent between the others when whoever paid had nothing', () => {
    const shares = sharesOf(
      steamboat({ ...plain, items: [item('Cake', 1000, 'ash', 'mei', 'jun')] }),
    )
    expect(shares).toEqual({ me: 0, ash: 334, mei: 333, jun: 333 })
  })

  it('never asks the payer for less than nothing when everyone else rounds up', () => {
    const shares = sharesOf(
      steamboat({
        ...plain,
        servicePercent: 10,
        present: ['me', 'ash', 'mei', 'jun'],
        items: [item('Gum', 6, 'me', 'ash', 'mei', 'jun')],
      }),
    )
    // 7 cents in all; 1.65 each would round up to 2.
    expect(shares).toEqual({ me: 1, ash: 2, mei: 2, jun: 2 })
    const tiny = sharesOf(
      steamboat({ ...plain, items: [item('Gum', 2, 'me', 'ash', 'mei', 'jun')] }),
    )
    expect(Object.values(tiny).reduce((a, b) => a + b, 0)).toBe(2)
    expect(Math.min(...Object.values(tiny))).toBeGreaterThanOrEqual(0)
  })

  it('takes a discount off for whoever it is for', () => {
    const shares = sharesOf(
      steamboat({
        ...plain,
        present: ['me', 'mei'],
        items: [item('Set', 2000, 'me', 'mei'), item('Voucher', -500, 'mei')],
      }),
    )
    expect(shares).toEqual({ me: 1000, mei: 500 })
  })

  it('always adds up to the receipt, whoever had what', () => {
    const everyone = ['me', 'ash', 'mei', 'jun', 'kai', 'sam', 'lee']
    for (let step = 1; step < 400; step += 1) {
      const had = (salt: number) => {
        const some = everyone.filter((_, index) => (step * salt * (index + 3)) % 7 < 4)
        return some.length > 0 ? some : ['mei']
      }
      const bill = steamboat({
        present: everyone,
        payer: step % 3 === 0 ? { kind: 'friend', id: 'kai' } : { kind: 'member', id: 'me' },
        items: [3, 5, 11].map((salt) =>
          item(`i${salt}`, ((step * salt * 37) % 4999) + 1, ...had(salt)),
        ),
      })
      const { shares, totalCents } = scanShares(bill)
      const all = [...shares.values()]
      expect(all.reduce((a, b) => a + b, 0)).toBe(totalCents)
      expect(Math.min(...all)).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('scanParts', () => {
  it('puts the two of you’s shares in Us, and what each friend had with friends', () => {
    expect(scanParts(steamboat(), members)).toEqual({
      us: { paidBy: 'me', amountCents: 2338 + 1439, otherOwesCents: 1439 },
      debts: [
        { friendId: 'mei', memberId: 'me', direction: 'to-member', owesCents: 2338 },
        { friendId: 'jun', memberId: 'me', direction: 'to-member', owesCents: 2878 },
      ],
    })
  })

  it('has nothing for Us when only friends were with you', () => {
    const parts = scanParts(
      steamboat({ present: ['me', 'mei'], items: [item('Set', 4800, 'me', 'mei')] }),
      members,
    )
    expect(parts.us).toBeNull()
    expect(parts.debts).toHaveLength(1)
  })

  it('when a friend paid, each of you owes them your own share, and nothing goes to Us', () => {
    expect(scanParts(steamboat({ payer: { kind: 'friend', id: 'mei' } }), members)).toEqual({
      us: null,
      debts: [
        { friendId: 'mei', memberId: 'me', direction: 'to-friend', owesCents: 2338 },
        { friendId: 'mei', memberId: 'ash', direction: 'to-friend', owesCents: 1439 },
      ],
    })
  })
})

describe('with only the two of you', () => {
  const two = steamboat({
    present: ['me', 'ash'],
    items: [item('Set', 100, 'me', 'ash'), item('Tea', 50, 'ash'), item('Beer', 60, 'me')],
  })

  it('is told apart from a receipt with friends', () => {
    expect(isOnlyTheTwoOfYou(two, members)).toBe(true)
    expect(isOnlyTheTwoOfYou(steamboat(), members)).toBe(false)
    expect(isOnlyTheTwoOfYou({ ...two, payer: { kind: 'friend', id: 'mei' } }, members)).toBe(false)
  })

  it('says who had each item as Us keeps it, from the payer’s side', () => {
    expect(itemsForTwo(two).map(({ forWhom }) => forWhom)).toEqual(['both', 'other', 'payer'])
  })
})

describe('isSameScan', () => {
  it('compares what was typed', () => {
    const scan = {
      ...steamboat(),
      id: 's',
      spentOn: '2027-01-02',
      description: 'Steamboat House',
      createdBy: 'me',
      createdAt: new Date(2027, 0, 2),
    }
    expect(isSameScan(scan, { ...scan, createdAt: new Date() })).toBe(true)
    expect(isSameScan(scan, { ...scan, items: scan.items.slice(1) })).toBe(false)
  })
})
