'use client'

import { sumCents } from '../../domain/wedding-amount.entity'
import { dueSoon, isPaid } from '../../domain/wedding-expense.entity'
import { useWeddingStore } from './use-wedding-store.hook'

/**
 * Everything Vendors shows (ADR-0021): the vendors and the totals paid and due soon across them.
 * The phone and desktop views only draw it.
 */
export const useWeddingVendors = () => {
  const { data, today } = useWeddingStore()
  const theirs = data.expenses.filter((expense) => expense.vendorId !== null)
  const paid = sumCents(theirs.filter(isPaid).map((expense) => expense.amountCents))
  const soon = sumCents(dueSoon(theirs, today).map((expense) => expense.amountCents))
  return { data, today, paid, soon }
}

export type WeddingVendors = ReturnType<typeof useWeddingVendors>
