import { describe, expect, it } from 'vitest'
import {
  dueSoon,
  expenseDraftSchema,
  isPaid,
  paymentStatus,
  paymentStatusLabel,
  sortExpenses,
  type Expense,
} from './wedding-expense.entity'

const expense = (id: string, overrides: Partial<Expense> = {}): Expense => ({
  id,
  description: id,
  category: 'venue',
  amountCents: 10000,
  dueOn: null,
  paidOn: null,
  vendorId: null,
  remind: true,
  ...overrides,
})

const today = '2030-05-01'

describe('expense drafts', () => {
  const draft = {
    description: ' Venue deposit ',
    category: 'venue' as const,
    amountCents: 150000,
    dueOn: '2030-05-10',
    paidOn: null,
    vendorId: 'v1',
    remind: true,
  }

  it('accepts a payment and trims its description', () => {
    expect(expenseDraftSchema.parse(draft).description).toBe('Venue deposit')
  })

  it('needs a positive amount, a known category and real dates', () => {
    expect(expenseDraftSchema.safeParse({ ...draft, amountCents: 0 }).success).toBe(false)
    expect(expenseDraftSchema.safeParse({ ...draft, category: 'music' }).success).toBe(false)
    expect(expenseDraftSchema.safeParse({ ...draft, dueOn: '2030-02-31' }).success).toBe(false)
  })
})

describe('payment status', () => {
  it.each([
    [expense('a', { paidOn: '2030-04-01' }), 'Paid'],
    [expense('b'), 'To pay'],
    [expense('c', { dueOn: '2030-05-01' }), 'Due today'],
    [expense('d', { dueOn: '2030-05-02' }), 'Due tomorrow'],
    [expense('e', { dueOn: '2030-05-10' }), 'Due in 9 days'],
    [expense('f', { dueOn: '2030-04-30' }), '1 day late'],
    [expense('g', { dueOn: '2030-04-28' }), '3 days late'],
  ])('labels %#', (item, label) => {
    expect(paymentStatusLabel(paymentStatus(item, today))).toBe(label)
  })

  it('knows a paid one', () => {
    expect(isPaid(expense('a', { paidOn: today }))).toBe(true)
    expect(isPaid(expense('b'))).toBe(false)
  })
})

describe('lists of payments', () => {
  const items = [
    expense('later', { dueOn: '2030-06-30' }),
    expense('soon', { dueOn: '2030-05-15' }),
    expense('late', { dueOn: '2030-04-20' }),
    expense('quiet', { dueOn: '2030-05-03', remind: false }),
    expense('undated'),
    expense('paid-old', { dueOn: '2030-05-02', paidOn: '2030-03-01' }),
    expense('paid-new', { paidOn: '2030-04-01' }),
  ]

  it('shows reminded, unpaid payments due within two weeks or late, soonest first', () => {
    expect(dueSoon(items, today).map((item) => item.id)).toEqual(['late', 'soon'])
  })

  it('sorts unpaid by due date with no date last, then paid latest first', () => {
    expect(sortExpenses(items).map((item) => item.id)).toEqual([
      'late',
      'quiet',
      'soon',
      'later',
      'undated',
      'paid-new',
      'paid-old',
    ])
  })
})
