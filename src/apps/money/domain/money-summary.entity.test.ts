import { describe, expect, it } from 'vitest'
import { testCategory } from './money-category.fixture'
import type { SharedExpense } from './money-shared-expense.entity'
import { mineMonth, UNCATEGORISED_BAR, US_SHARE_BAR, usMonth } from './money-summary.entity'
import type { MoneyTransaction } from './money-transaction.entity'

const category = (id: string, ownerId: string | null, monthlyBudgetCents: number | null = null) =>
  testCategory({ id, ownerId, monthlyBudgetCents })

const categories = [
  category('food', 'me', 60000),
  category('transport', 'me'),
  category('fun', 'me'),
  category('partner-food', 'partner'),
  category('groceries', null),
  category('dining', null),
]

let seq = 0
const charge = (overrides: Partial<MoneyTransaction>): MoneyTransaction => ({
  id: `t${(seq += 1)}`,
  ownerId: 'me',
  spentOn: '2026-11-05',
  description: 'GRAB',
  amountCents: 1000,
  kind: 'spend',
  categoryId: 'transport',
  note: null,
  source: 'app',
  sourceRef: null,
  createdAt: new Date(2026, 10, 5),
  ...overrides,
})

const shared = (overrides: Partial<SharedExpense>): SharedExpense => ({
  id: `e${(seq += 1)}`,
  spentOn: '2026-11-08',
  description: 'Sheng Siong',
  amountCents: 10000,
  categoryId: 'groceries',
  paidBy: 'me',
  otherOwesCents: 5000,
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
  createdBy: 'me',
  createdAt: new Date(2026, 10, 8),
  ...overrides,
})

describe('mineMonth', () => {
  const transactions = [
    charge({ amountCents: 1420 }),
    charge({ categoryId: 'food', amountCents: 64000 }),
    charge({ categoryId: null, description: 'FAIRPRICE', amountCents: 3855 }),
    charge({ categoryId: 'food', kind: 'refund', amountCents: 1000 }),
    charge({ kind: 'income', categoryId: null, amountCents: 500000 }),
    charge({ ownerId: 'partner', amountCents: 99999 }),
    charge({ spentOn: '2026-10-31', amountCents: 99999 }),
  ]

  const month = mineMonth({
    me: 'me',
    month: '2026-11',
    transactions,
    categories,
    usShareCents: 78400,
  })

  it('adds your own spending and your share of Us, but not income or other people', () => {
    expect(month.totalCents).toBe(1420 + 64000 + 3855 - 1000 + 78400)
    expect(month.incomeCents).toBe(500000)
    expect(month.transactions).toHaveLength(5)
  })

  it('shows bars by most spent, with budgets, loose charges and the Us share', () => {
    expect(
      month.bars.map(({ id, spentCents, budgetCents }) => [id, spentCents, budgetCents]),
    ).toEqual([
      [US_SHARE_BAR, 78400, null],
      ['food', 63000, 60000],
      [UNCATEGORISED_BAR, 3855, null],
      ['transport', 1420, null],
    ])
    expect(month.needsCategoryCount).toBe(1)
  })
})

describe('usMonth', () => {
  it('matches the design: $1,480 from you, $660 from Ash, $2,140 split 50/50', () => {
    const month = usMonth({
      me: 'me',
      month: '2026-11',
      categories,
      expenses: [
        shared({ amountCents: 148000, otherOwesCents: 74000, categoryId: 'groceries' }),
        shared({
          amountCents: 66000,
          otherOwesCents: 33000,
          paidBy: 'partner',
          categoryId: 'dining',
        }),
        shared({ spentOn: '2026-10-01', amountCents: 5000 }),
      ],
    })

    expect(month.totalCents).toBe(214000)
    expect(month.mePaidCents).toBe(148000)
    expect(month.partnerPaidCents).toBe(66000)
    expect(month.myShareCents).toBe(107000)
    expect(month.isEvenSplit).toBe(true)
    expect(month.bars.map(({ id }) => id)).toEqual(['groceries', 'dining'])
  })

  it('counts small categories toward their big one', () => {
    const month = usMonth({
      me: 'me',
      month: '2026-11',
      categories: [
        testCategory({ id: 'food', monthlyBudgetCents: 40_000 }),
        testCategory({ id: 'ramen', parentId: 'food' }),
      ],
      expenses: [
        shared({ amountCents: 4_200, categoryId: 'ramen' }),
        shared({ amountCents: 800, categoryId: 'food' }),
        shared({ amountCents: 300, categoryId: null }),
      ],
    })
    expect(month.bars).toEqual([
      { id: 'food', name: 'Food', spentCents: 5_000, budgetCents: 40_000 },
      { id: UNCATEGORISED_BAR, name: 'Needs sorting', spentCents: 300, budgetCents: null },
    ])
  })

  it('does not call an uneven month 50/50', () => {
    const month = usMonth({
      me: 'me',
      month: '2026-11',
      categories,
      expenses: [shared({ otherOwesCents: 10000 })],
    })
    expect(month.isEvenSplit).toBe(false)
  })
})
