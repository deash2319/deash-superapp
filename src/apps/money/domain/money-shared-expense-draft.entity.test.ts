import { describe, expect, it } from 'vitest'
import {
  expenseFromDraft,
  splitOfDraft,
  type SharedExpenseDraft,
} from './money-shared-expense-draft.entity'
import type { SharedExpense } from './money-shared-expense.entity'

const now = new Date(2026, 11, 12)

const draft = (overrides: Partial<SharedExpenseDraft> = {}): SharedExpenseDraft => ({
  id: 'e1',
  isNew: true,
  spentOn: '2026-12-10',
  description: 'Lamp',
  amountCents: 10_001,
  overseas: null,
  categoryId: null,
  paidBy: 'me',
  splitMode: 'percent',
  customCents: 0,
  percentSplit: { personId: 'me', percent: 65 },
  note: null,
  ...overrides,
})

const dinner: SharedExpense = {
  id: 'e1',
  spentOn: '2026-12-01',
  description: 'Crab dinner',
  amountCents: 3000,
  categoryId: null,
  paidBy: 'me',
  otherOwesCents: 2000,
  otherOwesPercent: null,
  servicePercent: 0,
  gstPercent: 0,
  items: [
    { id: 'i1', name: 'Crab', amountCents: 1000, forWhom: 'payer', position: 0 },
    { id: 'i2', name: 'Squid', amountCents: 2000, forWhom: 'other', position: 1 },
  ],
  note: 'Birthday',
  overseas: null,
  sortedBy: null,
  isToSort: false,
  settledBy: null,
  scanId: null,
  createdBy: 'partner',
  createdAt: new Date(2026, 11, 1),
}

describe('splitOfDraft', () => {
  it('works out what the one who did not pay owes, by who covers what', () => {
    expect(splitOfDraft(draft(), null)).toMatchObject({
      amountCents: 10_001,
      otherOwesCents: 3500,
      otherOwesPercent: 35,
    })
    expect(splitOfDraft(draft({ paidBy: 'partner' }), null)).toMatchObject({
      otherOwesCents: 6500,
      otherOwesPercent: 65,
    })
  })

  it('takes a set amount, and never more than the bill', () => {
    const custom = draft({ splitMode: 'custom', customCents: 420 })
    expect(splitOfDraft(custom, null)).toMatchObject({
      otherOwesCents: 420,
      otherOwesPercent: null,
    })
    expect(splitOfDraft({ ...custom, customCents: 99_999 }, null)?.otherOwesCents).toBe(10_001)
  })

  it('keeps the items, and who had what when the payer changes', () => {
    const keep = draft({ splitMode: 'items' })
    expect(splitOfDraft(keep, dinner)).toMatchObject({ amountCents: 3000, otherOwesCents: 2000 })
    const paidByOther = splitOfDraft({ ...keep, paidBy: 'partner' }, dinner)
    expect(paidByOther?.otherOwesCents).toBe(1000)
    expect(paidByOther?.items.map(({ forWhom }) => forWhom)).toEqual(['other', 'payer'])
  })

  it('has no items to keep on a bill without any', () => {
    expect(splitOfDraft(draft({ splitMode: 'items' }), null)).toBeNull()
    expect(splitOfDraft(draft({ splitMode: 'items' }), { ...dinner, items: [] })).toBeNull()
  })
})

describe('expenseFromDraft', () => {
  it('makes a new bill under the id it was given', () => {
    expect(expenseFromDraft(draft(), { meId: 'me', now, existing: null })).toMatchObject({
      id: 'e1',
      createdBy: 'me',
      createdAt: now,
      otherOwesCents: 3500,
      items: [],
    })
  })

  it('keeps who added a bill and when, and replaces its items with a plain split', () => {
    expect(expenseFromDraft(draft(), { meId: 'me', now, existing: dinner })).toEqual({
      ...dinner,
      spentOn: '2026-12-10',
      description: 'Lamp',
      amountCents: 10_001,
      otherOwesCents: 3500,
      otherOwesPercent: 35,
      servicePercent: null,
      gstPercent: null,
      items: [],
      note: null,
    })
  })

  it('is null when it should keep items that are not there', () => {
    const keep = draft({ splitMode: 'items' })
    expect(expenseFromDraft(keep, { meId: 'me', now, existing: null })).toBeNull()
  })

  it('keeps the name, day and payer of your part of a receipt with friends', () => {
    const part = { ...dinner, items: [], scanId: 'scan', settledBy: 'paid' }
    const edit = draft({ splitMode: 'items', description: 'Another name', paidBy: 'partner' })
    expect(expenseFromDraft(edit, { meId: 'me', now, existing: part })).toMatchObject({
      description: dinner.description,
      spentOn: dinner.spentOn,
      paidBy: dinner.paidBy,
      otherOwesCents: dinner.otherOwesCents,
      scanId: 'scan',
      settledBy: 'paid',
    })
    expect(expenseFromDraft(draft(), { meId: 'me', now, existing: part })).toBeNull()
  })
})
