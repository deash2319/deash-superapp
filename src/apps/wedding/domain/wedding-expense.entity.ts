import { z } from 'zod'
import { CATEGORIES, DUE_SOON_DAYS, NAME_MAX_LENGTH, type Category } from './wedding.constants'
import { daysBetween, isDateKey, type DateKey } from './wedding-day.entity'

/**
 * A payment for the wedding: paid when `paidOn` is set, otherwise still to pay. A vendor's
 * deposit and balance are its payments. `remind` lets it show under "due soon".
 */
export type Expense = {
  id: string
  description: string
  category: Category
  amountCents: number
  dueOn: DateKey | null
  paidOn: DateKey | null
  vendorId: string | null
  remind: boolean
}

const dateKey = z.string().refine(isDateKey, 'Pick a date.')

/** What the payment sheet sends. */
export const expenseDraftSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, 'Say what it is for.')
    .max(NAME_MAX_LENGTH, `Keep it under ${NAME_MAX_LENGTH} letters.`),
  category: z.enum(CATEGORIES),
  amountCents: z.number().int().positive('Enter an amount.'),
  dueOn: dateKey.nullable(),
  paidOn: dateKey.nullable(),
  vendorId: z.string().min(1).nullable(),
  remind: z.boolean(),
})
export type ExpenseDraft = z.input<typeof expenseDraftSchema>

export const isPaid = (expense: Expense) => expense.paidOn !== null

/** Where a payment stands today. */
export type PaymentStatus =
  | { kind: 'paid'; on: DateKey }
  | { kind: 'due'; days: number }
  | { kind: 'overdue'; days: number }
  | { kind: 'no-date' }

export const paymentStatus = (expense: Expense, today: DateKey): PaymentStatus => {
  if (expense.paidOn) return { kind: 'paid', on: expense.paidOn }
  if (!expense.dueOn) return { kind: 'no-date' }
  const days = daysBetween(today, expense.dueOn)
  return days < 0 ? { kind: 'overdue', days: -days } : { kind: 'due', days }
}

/** "Paid", "Due today", "Due tomorrow", "Due in 9 days", "3 days late", "To pay". */
export const paymentStatusLabel = (status: PaymentStatus) => {
  if (status.kind === 'paid') return 'Paid'
  if (status.kind === 'no-date') return 'To pay'
  if (status.kind === 'overdue')
    return status.days === 1 ? '1 day late' : `${status.days} days late`
  if (status.days === 0) return 'Due today'
  if (status.days === 1) return 'Due tomorrow'
  return `Due in ${status.days} days`
}

/** Unpaid, reminder on, and late or due within the next two weeks: soonest first. */
export const dueSoon = (expenses: readonly Expense[], today: DateKey) =>
  expenses
    .filter((expense) => {
      if (isPaid(expense) || !expense.remind || !expense.dueOn) return false
      return daysBetween(today, expense.dueOn) <= DUE_SOON_DAYS
    })
    .sort((a, b) => (a.dueOn ?? '').localeCompare(b.dueOn ?? ''))

/** The Expenses list: still to pay first by due date (no date last), then paid, latest first. */
export const sortExpenses = (expenses: readonly Expense[]) => {
  const unpaid = expenses
    .filter((expense) => !isPaid(expense))
    .sort((a, b) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999'))
  const paid = expenses
    .filter(isPaid)
    .sort((a, b) => (b.paidOn ?? '').localeCompare(a.paidOn ?? ''))
  return [...unpaid, ...paid]
}
