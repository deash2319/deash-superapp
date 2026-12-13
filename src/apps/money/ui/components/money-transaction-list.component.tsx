'use client'

import { ListRow } from '@/lib/ui/list-row'
import { formatMoney } from '../../domain/money-amount.entity'
import { dayLabel } from '../../domain/money-month.entity'
import { needsCategory, type MoneyTransaction } from '../../domain/money-transaction.entity'
import { useMoneyStore } from '../hooks/use-money-store.hook'

type MoneyTransactionListProps = {
  transactions: readonly MoneyTransaction[]
  onOpen: (transaction: MoneyTransaction) => void
}

/** Money in shows with a plus, so a refund or salary never reads as spending. */
export const signedAmount = (transaction: MoneyTransaction) => {
  const amount = formatMoney(transaction.amountCents, { exact: true })
  return transaction.kind === 'spend' ? amount : `+${amount}`
}

/** This month's own charges, newest first. One that needs a category says so. */
export const MoneyTransactionList = ({ transactions, onOpen }: MoneyTransactionListProps) => {
  const { data } = useMoneyStore()
  const nameOf = (categoryId: string | null) =>
    data.mineCategories.find(({ id }) => id === categoryId)?.name ?? 'Other'

  if (transactions.length === 0) {
    return <p className="type-caption">Nothing added this month yet.</p>
  }
  return (
    <ul className="-mx-4 flex flex-col">
      {transactions.map((transaction) => {
        const isLoose = needsCategory(transaction)
        const kind = transaction.kind === 'income' ? 'Money in' : nameOf(transaction.categoryId)
        return (
          <li key={transaction.id}>
            <ListRow
              asChild
              title={transaction.description}
              subtitle={`${dayLabel(transaction.spentOn)} · ${isLoose ? 'needs a category' : kind}`}
              trailing={
                <span className={isLoose ? 'font-semibold text-(--money-over)' : 'font-semibold'}>
                  {signedAmount(transaction)}
                </span>
              }
            >
              <button type="button" onClick={() => onOpen(transaction)} />
            </ListRow>
          </li>
        )
      })}
    </ul>
  )
}
