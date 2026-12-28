import { z } from 'zod'
import {
  CATEGORIES,
  NAME_MAX_LENGTH,
  NOTES_MAX_LENGTH,
  PHONE_MAX_LENGTH,
  type Category,
} from './wedding.constants'
import type { DateKey } from './wedding-day.entity'
import { isPaid, type Expense } from './wedding-expense.entity'
import { sumCents } from './wedding-amount.entity'

/** Someone we pay for the wedding: the venue, the florist, the photographer. */
export type Vendor = {
  id: string
  name: string
  category: Category
  contactName: string | null
  phone: string | null
  notes: string | null
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} letters.`)
    .nullable()
    .transform((value) => (value ? value : null))

/** What the vendor sheet sends. */
export const vendorDraftSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name the vendor.')
    .max(NAME_MAX_LENGTH, `Keep it under ${NAME_MAX_LENGTH} letters.`),
  category: z.enum(CATEGORIES),
  contactName: optionalText(NAME_MAX_LENGTH),
  phone: optionalText(PHONE_MAX_LENGTH),
  notes: optionalText(NOTES_MAX_LENGTH),
})
export type VendorDraft = z.input<typeof vendorDraftSchema>

/** What a vendor has been paid, what is left, and the next unpaid due date. */
export type VendorMoney = { paidCents: number; toPayCents: number; nextDueOn: DateKey | null }

export const vendorMoney = (vendorId: string, expenses: readonly Expense[]): VendorMoney => {
  const theirs = expenses.filter((expense) => expense.vendorId === vendorId)
  const unpaid = theirs.filter((expense) => !isPaid(expense))
  const dates = unpaid.flatMap((expense) => (expense.dueOn ? [expense.dueOn] : [])).sort()
  return {
    paidCents: sumCents(theirs.filter(isPaid).map((expense) => expense.amountCents)),
    toPayCents: sumCents(unpaid.map((expense) => expense.amountCents)),
    nextDueOn: dates[0] ?? null,
  }
}

/** True when any of the vendor's unpaid payments has its reminder on. */
export const vendorReminds = (vendorId: string, expenses: readonly Expense[]) =>
  expenses.some((expense) => expense.vendorId === vendorId && !isPaid(expense) && expense.remind)
