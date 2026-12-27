import { describe, expect, it } from 'vitest'
import type { SharedExpense } from '../domain/money-shared-expense.entity'
import { createMemoryCategoryRepository } from './money-category.memory-repository'
import { deleteSharedExpense } from './money-delete-shared-expense.use-case'
import { saveSharedExpense, type SharedExpenseDraft } from './money-save-shared-expense.use-case'

import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'

const people = { me: { id: 'me', name: 'Deon' }, partner: { id: 'partner', name: 'Ash' } }

/** $10 for you, $20 for Ash and $6 shared, with 10% service: Ash owes $25.30 of $39.60. */
const dinner: SharedExpense = {
  id: 'dinner',
  spentOn: '2026-12-01',
  description: 'Jumbo',
  amountCents: 3960,
  categoryId: null,
  paidBy: 'me',
  otherOwesCents: 2530,
  servicePercent: 10,
  gstPercent: 0,
  items: [
    { id: 'i1', name: 'Crab', amountCents: 1000, forWhom: 'payer', position: 0 },
    { id: 'i2', name: 'Squid', amountCents: 2000, forWhom: 'other', position: 1 },
    { id: 'i3', name: 'Tea', amountCents: 600, forWhom: 'both', position: 2 },
  ],
  note: null,
  createdBy: 'me',
  createdAt: new Date(2026, 11, 1),
}

const setup = (seed: SharedExpense[] = []) => {
  const expenses = createMemorySharedExpenseRepository(seed)
  const run = saveSharedExpense({
    people,
    expenses,
    categories: createMemoryCategoryRepository('me', [
      { id: 'groceries', ownerId: null, name: 'Groceries', monthlyBudgetCents: null, position: 0 },
      { id: 'food', ownerId: 'me', name: 'Food', monthlyBudgetCents: null, position: 0 },
    ]),
    newId: () => 'e1',
    now: () => new Date(2026, 11, 12),
  })
  return { expenses, run }
}

const draft = (overrides: Partial<SharedExpenseDraft> = {}): SharedExpenseDraft => ({
  id: null,
  spentOn: '2026-12-10',
  description: 'Sheng Siong',
  amountCents: 4201,
  categoryId: 'groceries',
  paidBy: 'partner',
  splitMode: 'half',
  customCents: 0,
  note: null,
  ...overrides,
})

describe('saveSharedExpense', () => {
  it('adds a bill either of you paid, split in half', async () => {
    const { expenses, run } = setup()
    const result = await run(draft())
    expect(result.ok && result.value).toMatchObject({
      paidBy: 'partner',
      otherOwesCents: 2100,
      createdBy: 'me',
    })
    expect(await expenses.list()).toHaveLength(1)
  })

  it('edits the split', async () => {
    const { expenses, run } = setup()
    await run(draft())
    await run(draft({ id: 'e1', splitMode: 'custom', customCents: 1000 }))
    expect((await expenses.findById('e1'))?.otherOwesCents).toBe(1000)
  })

  it('keeps an itemised bill as it is when only its name, day or note changes', async () => {
    const { expenses, run } = setup([dinner])
    const edit = draft({
      id: 'dinner',
      paidBy: 'me',
      splitMode: 'items',
      description: 'Jumbo East',
    })
    expect((await run({ ...edit, amountCents: 1 })).ok).toBe(true)
    expect(await expenses.findById('dinner')).toEqual({
      ...dinner,
      spentOn: '2026-12-10',
      description: 'Jumbo East',
      categoryId: 'groceries',
    })
  })

  it('keeps who had what when the other person turns out to have paid', async () => {
    const { expenses, run } = setup([dinner])
    await run(draft({ id: 'dinner', paidBy: 'partner', splitMode: 'items' }))
    const saved = await expenses.findById('dinner')
    expect(saved).toMatchObject({ amountCents: 3960, otherOwesCents: 3960 - 2530 })
    expect(saved?.items.map(({ forWhom }) => forWhom)).toEqual(['other', 'payer', 'both'])
  })

  it('replaces the items with a plain split when asked to, and has no items to keep otherwise', async () => {
    const { expenses, run } = setup([dinner])
    await run(draft({ id: 'dinner', paidBy: 'me', amountCents: 5000 }))
    expect(await expenses.findById('dinner')).toMatchObject({
      amountCents: 5000,
      otherOwesCents: 2500,
      servicePercent: null,
      items: [],
    })
    const keep = draft({ id: 'dinner', splitMode: 'items' })
    expect(await run(keep)).toEqual({ ok: false, error: 'invalid-input' })
    expect(await run({ ...keep, id: null })).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('refuses a private category, a payer outside the household and a zero amount', async () => {
    const { run } = setup()
    expect(await run(draft({ categoryId: 'food' }))).toEqual({ ok: false, error: 'invalid-input' })
    expect(await run(draft({ paidBy: 'stranger' }))).toEqual({ ok: false, error: 'invalid-input' })
    expect(await run(draft({ amountCents: 0 }))).toEqual({ ok: false, error: 'invalid-input' })
  })
})

describe('deleteSharedExpense', () => {
  it('removes a bill once', async () => {
    const { expenses, run } = setup()
    await run(draft())
    const remove = deleteSharedExpense({ expenses })
    expect(await remove('e1')).toEqual({ ok: true, value: null })
    expect(await remove('e1')).toEqual({ ok: false, error: 'not-found' })
  })
})
