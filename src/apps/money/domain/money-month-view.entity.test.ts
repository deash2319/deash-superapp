import { describe, expect, it } from 'vitest'
import { testCategory } from './money-category.fixture'
import { byCategory, byDay, spentByCategory } from './money-month-view.entity'
import { testBill } from './money-shared-expense.fixture'

const categories = [
  testCategory({ id: 'food', monthlyBudgetCents: 40_000 }),
  testCategory({ id: 'ramen', parentId: 'food' }),
  testCategory({ id: 'home', position: 1 }),
  testCategory({ id: 'power', parentId: 'home' }),
  testCategory({ id: 'travel', position: 2, monthlyBudgetCents: 90_000 }),
  testCategory({ id: 'wedding', position: 3 }),
]
const row = (id: string, spentOn: string, amountCents: number, categoryId: string | null) => ({
  expense: testBill(id, { spentOn, amountCents, categoryId }),
})
// Newest first, as the month's list is.
const rows = [
  row('power bill', '2027-01-02', 12_000, 'power'),
  row('supper', '2027-01-02', 4_200, 'ramen'),
  row('transfer', '2027-01-01', 50_000, null),
  row('snacks', '2027-01-01', 1_000, 'food'),
  row('old one', '2027-01-01', 300, 'deleted'),
]
const ids = (list: readonly { expense: { id: string } }[]) => list.map(({ expense }) => expense.id)

describe('byDay', () => {
  it('puts the bills under their day, in the order they came', () => {
    expect(byDay(rows).map(({ day, rows: bills }) => [day, ids(bills)])).toEqual([
      ['2027-01-02', ['power bill', 'supper']],
      ['2027-01-01', ['transfer', 'snacks', 'old one']],
    ])
    expect(byDay([])).toEqual([])
  })
})

describe('byCategory', () => {
  it('adds up each big category, biggest first, with what needs sorting last', () => {
    const sections = byCategory(rows, categories)
    expect(
      sections.map(({ big, totalCents, rows: bills }) => [big?.id, totalCents, ids(bills)]),
    ).toEqual([
      ['home', 12_000, ['power bill']],
      ['food', 5_200, ['supper', 'snacks']],
      // It has a budget, so nothing spent is worth seeing too.
      ['travel', 0, []],
      [undefined, 50_300, ['transfer', 'old one']],
    ])
  })

  it('leaves out what needs sorting when nothing does', () => {
    expect(byCategory(rows.slice(0, 1), [categories[2]!, categories[3]!])).toHaveLength(1)
  })
})

describe('spentByCategory', () => {
  it('adds up each category a bill is in, big or small, biggest first', () => {
    expect(
      spentByCategory(rows, categories).map(({ category, cents }) => [category?.id, cents]),
    ).toEqual([
      [undefined, 50_300],
      ['power', 12_000],
      ['ramen', 4_200],
      ['food', 1_000],
    ])
  })
})
