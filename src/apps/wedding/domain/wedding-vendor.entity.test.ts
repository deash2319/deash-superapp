import { describe, expect, it } from 'vitest'
import type { Expense } from './wedding-expense.entity'
import { vendorDraftSchema, vendorMoney, vendorReminds } from './wedding-vendor.entity'

const expense = (id: string, overrides: Partial<Expense>): Expense => ({
  id,
  description: id,
  category: 'flowers',
  amountCents: 10000,
  dueOn: null,
  paidOn: null,
  vendorId: 'v1',
  remind: false,
  ...overrides,
})

const expenses = [
  expense('deposit', { amountCents: 30000, paidOn: '2030-01-01' }),
  expense('balance', { amountCents: 45000, dueOn: '2030-06-01', remind: true }),
  expense('extra', { amountCents: 5000, dueOn: '2030-05-01' }),
  expense('other', { vendorId: 'v2', amountCents: 99900 }),
]

describe('vendors', () => {
  it('checks the draft and blanks empty contact details', () => {
    const parsed = vendorDraftSchema.parse({
      name: ' Petal & Stem ',
      category: 'flowers',
      contactName: '',
      phone: ' 6000 0000 ',
      notes: null,
    })
    expect(parsed).toEqual({
      name: 'Petal & Stem',
      category: 'flowers',
      contactName: null,
      phone: '6000 0000',
      notes: null,
    })
    expect(
      vendorDraftSchema.safeParse({
        name: '',
        category: 'flowers',
        contactName: null,
        phone: null,
        notes: null,
      }).success,
    ).toBe(false)
  })

  it('adds up what was paid, what is left and the next due date', () => {
    expect(vendorMoney('v1', expenses)).toEqual({
      paidCents: 30000,
      toPayCents: 50000,
      nextDueOn: '2030-05-01',
    })
    expect(vendorMoney('none', expenses)).toEqual({ paidCents: 0, toPayCents: 0, nextDueOn: null })
  })

  it('knows when a vendor has a reminder on an unpaid payment', () => {
    expect(vendorReminds('v1', expenses)).toBe(true)
    expect(vendorReminds('v2', expenses)).toBe(false)
  })
})
