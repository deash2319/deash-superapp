import { describe, expect, it } from 'vitest'
import {
  byNewest,
  inMonth,
  needsCategory,
  spendCents,
  type MoneyTransaction,
} from './money-transaction.entity'

const transaction = (overrides: Partial<MoneyTransaction>): MoneyTransaction => ({
  id: 't',
  ownerId: 'me',
  spentOn: '2026-11-03',
  description: 'GRAB',
  amountCents: 1420,
  kind: 'spend',
  categoryId: 'transport',
  note: null,
  source: 'app',
  sourceRef: null,
  createdAt: new Date(2026, 10, 3),
  ...overrides,
})

describe('spendCents', () => {
  it('counts spends, counts refunds back and leaves income out', () => {
    expect(spendCents(transaction({}))).toBe(1420)
    expect(spendCents(transaction({ kind: 'refund' }))).toBe(-1420)
    expect(spendCents(transaction({ kind: 'income' }))).toBe(0)
  })
})

describe('needsCategory', () => {
  it('flags spends without a category but not income', () => {
    expect(needsCategory(transaction({ categoryId: null }))).toBe(true)
    expect(needsCategory(transaction({ categoryId: null, kind: 'income' }))).toBe(false)
    expect(needsCategory(transaction({}))).toBe(false)
  })
})

describe('inMonth and byNewest', () => {
  const rows = [
    transaction({ id: 'a', spentOn: '2026-11-01' }),
    transaction({ id: 'b', spentOn: '2026-11-20', createdAt: new Date(2026, 10, 20, 9) }),
    transaction({ id: 'c', spentOn: '2026-11-20', createdAt: new Date(2026, 10, 20, 18) }),
    transaction({ id: 'd', spentOn: '2026-10-31' }),
  ]

  it('keeps one month', () => {
    expect(inMonth(rows, '2026-11').map(({ id }) => id)).toEqual(['a', 'b', 'c'])
  })

  it('sorts newest day first, then latest added', () => {
    expect(byNewest(rows).map(({ id }) => id)).toEqual(['c', 'b', 'a', 'd'])
  })
})
