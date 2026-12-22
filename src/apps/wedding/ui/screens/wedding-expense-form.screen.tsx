'use client'

import { useRouter } from 'next/navigation'
import { WeddingBackHeader, WeddingMissing } from '../components/wedding-form-parts.component'
import { WeddingExpenseForm } from '../components/wedding-expense-form.component'
import { useWeddingIsDesktop } from '../hooks/use-wedding-is-desktop.hook'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingExpensesScreen } from './wedding-expenses.screen'

export {
  toExpenseDraft,
  type ExpenseFormValues,
} from '../components/wedding-expense-form.component'

const BACK = '/wedding/expenses'

/** Add a payment, or change one, such as marking it paid: `expenseId` null adds. On a laptop the
 * address opens the list with this form in its side panel instead (ADR-0021, R6).
 */
export const WeddingExpenseFormScreen = ({ expenseId }: { expenseId: string | null }) => {
  const router = useRouter()
  const { data } = useWeddingStore()
  const isDesktop = useWeddingIsDesktop()
  if (isDesktop) return <WeddingExpensesScreen initialOpen={expenseId ?? 'new'} />

  const expense = expenseId ? (data.expenses.find((each) => each.id === expenseId) ?? null) : null
  return (
    <main className="flex flex-1 flex-col">
      <WeddingBackHeader
        kicker="Expenses"
        title={expenseId ? 'Edit payment' : 'Add expense'}
        backHref={BACK}
      />
      {expenseId && !expense ? (
        <WeddingMissing title="That payment is gone" backHref={BACK} backLabel="Back to expenses" />
      ) : (
        <WeddingExpenseForm
          key={expense?.id ?? 'new'}
          expense={expense}
          onDone={() => router.push(BACK)}
        />
      )}
    </main>
  )
}
