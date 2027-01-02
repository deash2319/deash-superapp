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
  otherOwesPercent: null,
  servicePercent: null,
  gstPercent: null,
  items: [
    { id: 'i1', name: 'Rice', amountCents: 1000, forWhom: 'both', position: 0 },
    { id: 'i2', name: 'Fish', amountCents: 2000, forWhom: 'both', position: 1 },
  ],
  note: null,
  overseas: null,
  sortedBy: null,
  isToSort: false,
  settledBy: null,
  scanId: null,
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

  it('keeps the percentage a bill was split by', async () => {
    const { db } = fakeDb()
    const repository = createSupabaseSharedExpenseRepository(db)
    const byPercent = { ...expense, items: [], otherOwesCents: 1050, otherOwesPercent: 35 }
    await repository.save(byPercent)
    expect(await repository.findById('e1')).toEqual(byPercent)
    await repository.save({ ...byPercent, otherOwesCents: 3000, otherOwesPercent: null })
    expect((await repository.findById('e1'))?.otherOwesPercent).toBeNull()
  })

  it('keeps what was paid in another currency, and can go back to SGD', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseSharedExpenseRepository(db)
    const overseas = { currency: 'JPY', amount: 3200, rate: 125, isEstimate: true } as const
    const abroad = { ...expense, items: [], amountCents: 2560, otherOwesCents: 1280, overseas }
    await repository.save(abroad)
    expect(rows(EXPENSES)[0]).toMatchObject({
      amount_cents: 2560,
      original_currency: 'JPY',
      original_amount: 3200,
      original_rate: 125,
      is_estimate: true,
    })
    expect(await repository.findById('e1')).toEqual(abroad)
    await repository.save({ ...abroad, overseas: null })
    expect((await repository.findById('e1'))?.overseas).toBeNull()
  })

  it('only writes the category and note of a receipt’s part, whose amounts the receipt has', async () => {
    const { db } = fakeDb()
    const repository = createSupabaseSharedExpenseRepository(db)
    const part = { ...expense, items: [] }
    await repository.save(part)
    await repository.save({ ...part, scanId: 'scan', amountCents: 999, note: 'Birthday' })
    expect(await repository.findById('e1')).toEqual({ ...part, note: 'Birthday' })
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

  it('moves the bills of one category to another, and no others', async () => {
    const { db, rows } = fakeDb({
      [EXPENSES]: [
        { ...live, id: 'e1', category_id: 'ramen' },
        { ...live, id: 'e2', category_id: 'travel' },
        { ...live, id: 'e3', category_id: 'ramen', is_deleted: true },
      ],
    })
    await createSupabaseSharedExpenseRepository(db).moveCategory('ramen', 'food')
    expect(rows(EXPENSES).map((row) => row.category_id)).toEqual(['food', 'travel', 'ramen'])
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

  it('a retried new bill that was deleted meanwhile stays deleted', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseSharedExpenseRepository(db)
    const plain = { ...expense, items: [] }
    await repository.save(plain)
    await repository.softDelete('e1')
    await repository.save(plain)
    expect(rows(EXPENSES)).toEqual([expect.objectContaining({ id: 'e1', is_deleted: true })])
    expect(await repository.list()).toEqual([])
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
          other_owes_percent: null,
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

  it('leaves the category as it is there when the change is about something else', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseSharedExpenseRepository(db)
    await repository.save(expense)
    const [row] = rows(EXPENSES)
    Object.assign(row ?? {}, { category_id: 'ramen', category_set_by: 'auto' })
    await repository.save(
      { ...expense, amountCents: 999, otherOwesCents: 1 },
      { keepsCategory: true },
    )
    expect(row).toMatchObject({ amount_cents: 999, category_id: 'ramen' })
    expect(await repository.findById(expense.id)).toMatchObject({
      sortedBy: 'auto',
      isToSort: false,
    })
    await repository.save({ ...expense, categoryId: null })
    expect(row).toMatchObject({ category_id: null })
  })

  it('says which bills wait to be sorted', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseSharedExpenseRepository(db)
    await repository.save({ ...expense, categoryId: null })
    const [row] = rows(EXPENSES)
    const isToSort = async () => (await repository.findById(expense.id))?.isToSort
    expect(await isToSort()).toBe(false)
    Object.assign(row ?? {}, { sort_tries: 0 })
    expect(await isToSort()).toBe(true)
    Object.assign(row ?? {}, { sort_tries: 3 })
    expect(await isToSort()).toBe(false)
  })
})
