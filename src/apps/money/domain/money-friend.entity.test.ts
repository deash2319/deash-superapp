import { describe, expect, it } from 'vitest'
import { sumCents } from './money-amount.entity'
import {
  friendsOverview,
  leftOnBill,
  leftToPay,
  overpaidBy,
  shareEvenly,
  totalOfBill,
  type FriendBill,
} from './money-friend.entity'

const bill = (
  id: string,
  owedTo: string,
  people: [owes: number, paid: number][],
  spentOn = '2026-12-10',
): FriendBill => ({
  id,
  owedTo,
  spentOn,
  description: id,
  note: null,
  people: people.map(([owesCents, paidCents], position) => ({
    id: `${id}-${position}`,
    name: `Friend ${position}`,
    owesCents,
    paidCents,
    position,
  })),
  createdBy: owedTo,
  createdAt: new Date(2026, 11, 10),
})

describe('what a friend still owes', () => {
  it('goes down with part payments and stops at zero', () => {
    expect(leftToPay({ owesCents: 3000, paidCents: 0 })).toBe(3000)
    expect(leftToPay({ owesCents: 3000, paidCents: 1050 })).toBe(1950)
    expect(leftToPay({ owesCents: 3000, paidCents: 3000 })).toBe(0)
    expect(leftToPay({ owesCents: 3000, paidCents: 5000 })).toBe(0)
    expect(overpaidBy({ owesCents: 3000, paidCents: 5000 })).toBe(2000)
    expect(overpaidBy({ owesCents: 3000, paidCents: 1000 })).toBe(0)
  })

  it('is not made up for by someone else paying too much', () => {
    const dinner = bill('dinner', 'me', [
      [3000, 5000],
      [3000, 1000],
    ])
    expect(leftOnBill(dinner)).toBe(2000)
    expect(totalOfBill(dinner)).toBe(6000)
  })
})

describe('shareEvenly', () => {
  it('gives the odd cents to the first people', () => {
    expect(shareEvenly(1000, 3)).toEqual([334, 333, 333])
    expect(shareEvenly(1001, 2)).toEqual([501, 500])
    expect(shareEvenly(5, 1)).toEqual([5])
    expect(shareEvenly(1000, 0)).toEqual([])
  })

  it('always adds up to the total, with nobody more than a cent apart', () => {
    for (const total of [1, 7, 99, 100, 10_001, 123_457]) {
      for (let count = 1; count <= 50; count += 1) {
        const shares = shareEvenly(total, count)
        expect(sumCents(shares)).toBe(total)
        expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe('friendsOverview', () => {
  it('adds up what is owed to each of you, and puts paid bills aside', () => {
    const overview = friendsOverview([
      bill('old', 'me', [[1000, 0]], '2026-10-01'),
      bill('paid', 'me', [
        [2500, 2500],
        [2500, 2600],
      ]),
      bill('new', 'me', [
        [3000, 1000],
        [3000, 0],
      ]),
      bill('hers', 'ash', [[12_800, 800]], '2026-12-11'),
    ])
    expect(overview.open.map(({ id }) => id)).toEqual(['hers', 'new', 'old'])
    expect(overview.collected.map(({ id }) => id)).toEqual(['paid'])
    expect(overview.owedCents.get('me')).toBe(6000)
    expect(overview.owedCents.get('ash')).toBe(12_000)
  })

  it('totals match the bills shown as open', () => {
    const { open, owedCents } = friendsOverview([
      bill('a', 'me', [[101, 100]]),
      bill('b', 'ash', [[7, 9]]),
      bill('c', 'me', [[333, 1]]),
    ])
    const shown = sumCents(open.map(leftOnBill))
    expect(sumCents([...owedCents.values()])).toBe(shown)
    expect(shown).toBe(333)
  })

  it('keeps a bill with nobody on it open, so it can be fixed', () => {
    expect(friendsOverview([bill('empty', 'me', [])]).open).toHaveLength(1)
  })
})
