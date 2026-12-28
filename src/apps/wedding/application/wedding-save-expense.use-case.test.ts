import { describe, expect, it } from 'vitest'
import type { Expense } from '../domain/wedding-expense.entity'
import type { Vendor } from '../domain/wedding-vendor.entity'
import { createMemoryRowRepository } from './wedding-row.memory-repository'
import { deleteExpense, saveExpense } from './wedding-save-expense.use-case'

const draft = {
  description: 'Flowers balance',
  category: 'flowers' as const,
  amountCents: 45000,
  dueOn: '2030-05-10',
  paidOn: null,
  vendorId: 'v1',
  remind: true,
}

const setup = () => {
  const expenses = createMemoryRowRepository<Expense>()
  const vendors = createMemoryRowRepository<Vendor>([
    { id: 'v1', name: 'Florist', category: 'flowers', contactName: null, phone: null, notes: null },
  ])
  return { expenses, save: saveExpense({ expenses, vendors, newId: () => 'e1' }) }
}

describe('payments', () => {
  it('adds a payment and marks it paid later', async () => {
    const { expenses, save } = setup()
    expect(await save({ id: null, draft })).toEqual({ ok: true, value: { ...draft, id: 'e1' } })
    await save({ id: 'e1', draft: { ...draft, paidOn: '2030-05-09' } })
    expect(await expenses.findById('e1')).toMatchObject({ paidOn: '2030-05-09' })
  })

  it('refuses bad input, an unknown payment and an unknown vendor', async () => {
    const { save } = setup()
    expect(await save({ id: null, draft: { ...draft, amountCents: 0 } })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await save({ id: 'gone', draft })).toEqual({ ok: false, error: 'not-found' })
    expect(await save({ id: null, draft: { ...draft, vendorId: 'gone' } })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })

  it('removes a payment', async () => {
    const { expenses, save } = setup()
    await save({ id: null, draft })
    expect(await deleteExpense({ expenses })('e1')).toEqual({ ok: true, value: undefined })
    expect(await expenses.list()).toEqual([])
    expect(await deleteExpense({ expenses })('e1')).toEqual({ ok: false, error: 'not-found' })
  })
})
