'use client'

import { useState } from 'react'
import type { Category } from '../../domain/wedding.constants'
import { dueSoon, sortExpenses } from '../../domain/wedding-expense.entity'
import { budgetSummary } from '../../domain/wedding-summary.entity'
import { useWeddingStore } from './use-wedding-store.hook'

export type ExpenseFilter = 'all' | Category

/**
 * Everything Expenses shows (ADR-0021): the budget, payments due soon, the category picked and
 * the payments shown. The phone and desktop views only draw it.
 */
export const useWeddingExpenses = () => {
  const { data, today } = useWeddingStore()
  const [filter, setFilter] = useState<ExpenseFilter>('all')
  const budget = budgetSummary(data.expenses, data.settings.budgetCents)
  const soon = dueSoon(data.expenses, today)
  const shown = sortExpenses(
    filter === 'all' ? data.expenses : data.expenses.filter((each) => each.category === filter),
  )
  return { data, today, filter, setFilter, budget, soon, next: soon[0], shown }
}

export type WeddingExpenses = ReturnType<typeof useWeddingExpenses>
