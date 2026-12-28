import { describe, expect, it } from 'vitest'
import type { Expense } from '../domain/wedding-expense.entity'
import type { Vendor } from '../domain/wedding-vendor.entity'
import { createMemoryRowRepository } from './wedding-row.memory-repository'
import { deleteVendor, saveVendor } from './wedding-save-vendor.use-case'

const draft = {
  name: 'Petal & Stem',
  category: 'flowers' as const,
  contactName: 'Iris',
  phone: null,
  notes: null,
}

describe('vendors', () => {
  it('adds and changes a vendor', async () => {
    const vendors = createMemoryRowRepository<Vendor>()
    const save = saveVendor({ vendors, newId: () => 'v1' })
    expect(await save({ id: null, draft })).toEqual({ ok: true, value: { ...draft, id: 'v1' } })
    await save({ id: 'v1', draft: { ...draft, phone: '6000 0000' } })
    expect(await vendors.findById('v1')).toMatchObject({ phone: '6000 0000' })
    expect(await save({ id: 'gone', draft })).toEqual({ ok: false, error: 'not-found' })
    expect(await save({ id: null, draft: { ...draft, name: '' } })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('keeps a removed vendor’s payments, untied from it', async () => {
    const vendors = createMemoryRowRepository<Vendor>([{ ...draft, id: 'v1' }])
    const expenses = createMemoryRowRepository<Expense>([
      {
        id: 'e1',
        description: 'Deposit',
        category: 'flowers',
        amountCents: 30000,
        dueOn: null,
        paidOn: '2030-01-01',
        vendorId: 'v1',
        remind: true,
      },
    ])
    expect(await deleteVendor({ vendors, expenses })('v1')).toEqual({ ok: true, value: undefined })
    expect(await vendors.list()).toEqual([])
    expect(await expenses.findById('e1')).toMatchObject({ vendorId: null })
    expect(await deleteVendor({ vendors, expenses })('v1')).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
