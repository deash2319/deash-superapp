import { describe, expect, it } from 'vitest'
import type { SharedExpense } from '../domain/money-shared-expense.entity'
import { createSupabaseSharedExpenseRepository } from './money-shared-expense.supabase-repository'
import { fakeDb, live, ME, NOW, PARTNER } from './money-test-rows.fixture'

const EXPENSES = 'money.shared_expenses'
const ITEMS = 'money.split_items'

const expense: SharedExpense = {
  id: 'e1',
  spentOn: '2026-12-02',
  description: 'Dinner',
  amountCents: 3000,
  categoryId: null,
  paidBy: PARTNER,
  otherOwesCents: 1500,
  servicePercent: null,
  gstPercent: null,
  items: [
    { id: 'i1', name: 'Rice', amountCents: 1000, forWhom: 'both', position: 0 },
    { id: 'i2', name: 'Fish', amountCents: 2000, forWhom: 'both', position: 1 },
  ],
  note: null,
  createdBy: ME,
  createdAt: NOW,
}

describe('Supabase shared expenses', () => {
  it('saves a bill with its items, then reads it back the same', async () => {
    const { db } = fakeDb()
    const repository = createSupabaseSharedExpenseRepository(db)
    await repository.save(expense)
    expect(await repository.list()).toEqual([expense])
    expect(await repository.findById('e1')).toEqual(expense)
  })

  it('on edit, removes dropped items, changes kept ones and adds new ones', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseSharedExpenseRepository(db)
    await repository.save(expense)
    await repository.save({
      ...expense,
      items: [
        { id: 'i2', name: 'Fish curry', amountCents: 2000, forWhom: 'both', position: 0 },
        { id: 'i3', name: 'Tea', amountCents: 300, forWhom: 'payer', position: 1 },
      ],
    })
    const byId = Object.fromEntries(rows(ITEMS).map((row) => [row.id, row]))
    expect(byId.i1).toMatchObject({ is_deleted: true, deleted_by: ME })
    expect(byId.i2).toMatchObject({ name: 'Fish curry', position: 0 })
    expect(byId.i3).toMatchObject({ name: 'Tea', expense_id: 'e1', household_id: 'household-1' })
    expect((await repository.findById('e1'))?.items.map((item) => item.id)).toEqual(['i2', 'i3'])
  })

  it('soft-deletes a bill and its items', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseSharedExpenseRepository(db)
    await repository.save(expense)
    await repository.softDelete('e1')
    expect(rows(EXPENSES)[0]?.is_deleted).toBe(true)
    expect(rows(ITEMS).every((row) => row.is_deleted === true)).toBe(true)
    expect(await repository.list()).toEqual([])
    expect(await repository.findById('e1')).toBeNull()
  })

  it('leaves out deleted rows when listing', async () => {
    const { db } = fakeDb({
      [EXPENSES]: [
        {
          ...live,
          id: 'gone',
          spent_on: '2026-12-01',
          description: 'x',
          amount_cents: 1,
          category_id: null,
          paid_by: ME,
          other_owes_cents: 0,
          service_percent: null,
          gst_percent: null,
          note: null,
          created_by: ME,
          created_at: NOW.toISOString(),
          is_deleted: true,
        },
      ],
    })
    expect(await createSupabaseSharedExpenseRepository(db).list()).toEqual([])
  })
})
