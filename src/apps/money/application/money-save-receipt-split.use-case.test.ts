import { describe, expect, it } from 'vitest'
import { createMemoryCategoryRepository } from './money-category.memory-repository'
import { saveReceiptSplit, type ReceiptSplitDraft } from './money-save-receipt-split.use-case'
import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'

const people = { me: { id: 'me', name: 'Deon' }, partner: { id: 'partner', name: 'Ash' } }

const setup = () => {
  const expenses = createMemorySharedExpenseRepository()
  let next = 0
  const run = saveReceiptSplit({
    people,
    expenses,
    categories: createMemoryCategoryRepository('me', [
      {
        id: 'dining',
        ownerId: null,
        name: 'Dining',
        monthlyBudgetCents: null,
        position: 0,
        split: null,
      },
    ]),
    newId: () => `id${(next += 1)}`,
    now: () => new Date(2026, 11, 12),
  })
  return { expenses, run }
}

const draft: ReceiptSplitDraft = {
  spentOn: '2026-12-12',
  description: 'Jumbo Seafood',
  categoryId: 'dining',
  paidBy: 'me',
  servicePercent: 10,
  gstPercent: 9,
  lines: [
    { name: 'Chilli crab', amountCents: 6800, forWhom: 'both' },
    { name: 'Salted egg squid', amountCents: 1800, forWhom: 'both' },
    { name: 'Teh peng x2', amountCents: 560, forWhom: 'both' },
    { name: 'Durian dessert', amountCents: 900, forWhom: 'other' },
    { name: 'Beer', amountCents: 1400, forWhom: 'payer' },
  ],
}

describe('saveReceiptSplit', () => {
  it('adds the design’s bill to Us: $137.41, Ash owes $65.71, items kept in order', async () => {
    const { expenses, run } = setup()
    const result = await run(draft)
    expect(result.ok && result.value).toMatchObject({
      amountCents: 13741,
      otherOwesCents: 6571,
      servicePercent: 10,
      gstPercent: 9,
    })
    const [saved] = await expenses.list()
    expect(saved?.items.map(({ name, position }) => [name, position])).toEqual([
      ['Chilli crab', 0],
      ['Salted egg squid', 1],
      ['Teh peng x2', 2],
      ['Durian dessert', 3],
      ['Beer', 4],
    ])
  })

  it('refuses no items, a blank item, a zero amount and a silly service charge', async () => {
    const { run } = setup()
    for (const bad of [
      { ...draft, lines: [] },
      { ...draft, lines: [{ name: ' ', amountCents: 100, forWhom: 'both' as const }] },
      { ...draft, lines: [{ name: 'Rice', amountCents: 0, forWhom: 'both' as const }] },
      { ...draft, servicePercent: 50 },
      { ...draft, lines: [{ name: 'Voucher', amountCents: -500, forWhom: 'both' as const }] },
    ]) {
      expect(await run(bad)).toEqual({ ok: false, error: 'invalid-input' })
    }
  })
})
