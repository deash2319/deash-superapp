import { Suspense } from 'react'
import { WeddingExpenseFormScreen } from '@/apps/wedding'

type Params = PageProps<'/wedding/expenses/[expenseId]'>['params']

const ExpenseForm = async ({ params }: { params: Params }) => {
  const { expenseId } = await params
  return <WeddingExpenseFormScreen expenseId={expenseId} />
}

/** The id is only known when the page is opened, so the form waits for it. */
const WeddingExpensePage = ({ params }: PageProps<'/wedding/expenses/[expenseId]'>) => (
  <Suspense>
    <ExpenseForm params={params} />
  </Suspense>
)

export default WeddingExpensePage
