import { describe, expect, it } from 'vitest'
import { createMemoryCategoryRepository } from './money-category.memory-repository'
import { deleteSharedExpense } from './money-delete-shared-expense.use-case'
import { saveSharedExpense, type SharedExpenseDraft } from './money-save-shared-expense.use-case'
import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'

const people = { me: { id: 'me', name: 'Deon' }, partner: { id: 'partner', name: 'Ash' } }

const setup = () => {
  const expenses = createMemorySharedExpenseRepository()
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
