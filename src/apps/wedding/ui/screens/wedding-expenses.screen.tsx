'use client'

import { WeddingExpensesDesktop } from '../components/wedding-expenses-desktop.component'
import { WeddingExpensesPhone } from '../components/wedding-expenses-phone.component'
import { useWeddingExpenses } from '../hooks/use-wedding-expenses.hook'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'

export { budgetLine } from '../components/wedding-expenses-phone.component'

/**
 * Money spent against the budget, payments due soon, then every payment by category. One hook
 * holds the state, above the choice of layout (ADR-0021). `initialOpen` opens a payment (or
 * `new`) in the desktop panel, for addresses like `/wedding/expenses/<id>`.
 */
export const WeddingExpensesScreen = ({ initialOpen = null }: { initialOpen?: string | null }) => {
  const expenses = useWeddingExpenses()
  return useWeddingIsDesktop() ? (
    <WeddingExpensesDesktop expenses={expenses} initialOpen={initialOpen} />
  ) : (
    <WeddingExpensesPhone expenses={expenses} />
  )
}
