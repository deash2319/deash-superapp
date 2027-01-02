import { describe, expect, it } from 'vitest'
import {
  balanceFor,
  filedByPerson,
  isEvenSplit,
  otherOwesFor,
  shareOf,
  splitModeOf,
  type Settlement,
  type SharedExpense,
} from './money-shared-expense.entity'

const expense = (paidBy: string, amountCents: number, otherOwesCents: number): SharedExpense => ({
  id: `${paidBy}-${amountCents}`,
  spentOn: '2026-11-10',
  description: 'Groceries',
  amountCents,
  categoryId: null,
  paidBy,
  otherOwesCents,
  otherOwesPercent: null,
  servicePercent: null,
  gstPercent: null,
  items: [],
  note: null,
  overseas: null,
  sortedBy: null,
  isToSort: false,
  settledBy: null,
  scanId: null,
  createdBy: paidBy,
  createdAt: new Date(2026, 10, 10),
})

const settlement = (fromId: string, toId: string, amountCents: number): Settlement => ({
  id: `${fromId}-${amountCents}`,
  fromId,
  toId,
  amountCents,
  settledOn: '2026-11-30',
  note: null,
  createdAt: new Date(2026, 10, 30),
})

describe('filedByPerson', () => {
  const waiting = { categoryId: null, sortedBy: null, isToSort: true }
  const sorted = { categoryId: 'food', sortedBy: 'auto' as const, isToSort: false }

  it.each([
    ['a new bill without one waits to be sorted', null, null, waiting],
    ['a new bill with one is the person’s', 'food', null, { ...sorted, sortedBy: 'person' }],
    ['a waiting bill goes on waiting', null, waiting, waiting],
    ['a sorted bill stays as it was sorted', 'food', sorted, sorted],
    [
      'another category is the person’s',
      'fun',
      sorted,
      { categoryId: 'fun', sortedBy: 'person', isToSort: false },
    ],
    [
      'a cleared one is never sorted again',
      null,
      sorted,
      { categoryId: null, sortedBy: 'person', isToSort: false },
    ],
  ])('%s', (_, categoryId, before, filed) => {
    expect(filedByPerson(categoryId, before)).toEqual(filed)
  })
})

describe('otherOwesFor', () => {
  it('splits in half and gives the odd cent to the payer', () => {
    expect(otherOwesFor(4200, 'half')).toBe(2100)
    expect(otherOwesFor(4201, 'half')).toBe(2100)
  })

  it('handles all-theirs, all-mine and a custom amount capped at the bill', () => {
    expect(otherOwesFor(4200, 'all-theirs')).toBe(4200)
    expect(otherOwesFor(4200, 'all-mine')).toBe(0)
    expect(otherOwesFor(4200, 'custom', { customCents: 1000 })).toBe(1000)
    expect(otherOwesFor(4200, 'custom', { customCents: 9000 })).toBe(4200)
    expect(otherOwesFor(4200, 'custom', { customCents: -5 })).toBe(0)
  })
})

describe('splitting by percentage', () => {
  it('takes the percentage of the bill, leaving a part of a cent with the payer', () => {
    expect(otherOwesFor(200_000, 'percent', { otherPercent: 35 })).toBe(70_000)
    expect(otherOwesFor(1001, 'percent', { otherPercent: 35 })).toBe(350)
    expect(otherOwesFor(1001, 'percent')).toBe(otherOwesFor(1001, 'half'))
  })

  it('reads back as a percentage, even when the cents look like another split', () => {
    const even = { amountCents: 4200, otherOwesCents: 2100, otherOwesPercent: 50 }
    expect(splitModeOf(even)).toBe('percent')
    expect(isEvenSplit(even)).toBe(true)
    expect(isEvenSplit({ amountCents: 4200, otherOwesCents: 1470 })).toBe(false)
    expect(splitModeOf({ amountCents: 4200, otherOwesCents: 0, otherOwesPercent: 0 })).toBe(
      'percent',
    )
  })
})

describe('splitModeOf', () => {
  it('reads the mode back from the amounts', () => {
    expect(splitModeOf({ amountCents: 4201, otherOwesCents: 2100, otherOwesPercent: null })).toBe(
      'half',
    )
    expect(splitModeOf({ amountCents: 4200, otherOwesCents: 4200, otherOwesPercent: null })).toBe(
      'all-theirs',
    )
    expect(splitModeOf({ amountCents: 4200, otherOwesCents: 0, otherOwesPercent: null })).toBe(
      'all-mine',
    )
    expect(splitModeOf({ amountCents: 4200, otherOwesCents: 1000, otherOwesPercent: null })).toBe(
      'custom',
    )
  })
})

describe('shareOf', () => {
  it('gives the payer the rest and the other what they owe', () => {
    const bill = expense('me', 4201, 2100)
    expect(shareOf(bill, 'me')).toBe(2101)
    expect(shareOf(bill, 'partner')).toBe(2100)
  })
})

describe('balanceFor', () => {
  it('matches the design: you paid $1,480, Ash $660, split 50/50, so Ash owes $410', () => {
    const expenses = [expense('me', 148000, 74000), expense('partner', 66000, 33000)]
    expect(balanceFor('me', expenses, [])).toBe(41000)
    expect(balanceFor('partner', expenses, [])).toBe(-41000)
  })

  it('takes settlements off in both directions', () => {
    const expenses = [expense('me', 148000, 74000), expense('partner', 66000, 33000)]
    expect(balanceFor('me', expenses, [settlement('partner', 'me', 41000)])).toBe(0)
    expect(balanceFor('me', expenses, [settlement('me', 'partner', 1000)])).toBe(42000)
  })

  it('is zero with nothing shared', () => {
    expect(balanceFor('me', [], [])).toBe(0)
  })
})
