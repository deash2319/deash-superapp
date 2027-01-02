import { formatMoney } from '../../domain/money-amount.entity'
import { formatOverseas } from '../../domain/money-currency.entity'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import { shareWords, splitKindOf } from '../../domain/money-us-review.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { UNSORTED_NAME } from '../../domain/money.constants'
import { MoneyCategoryIcon } from './money-category-icon.component'

const exact = (cents: number) => formatMoney(cents, { exact: true })

/** Who owes what for one bill, in as few words as fit under its amount. */
export const owedWords = (owedCents: number, other: string) => {
  if (owedCents === 0) return 'nothing owed'
  return owedCents > 0 ? `${other} owes ${exact(owedCents)}` : `you owe ${exact(-owedCents)}`
}

type MoneyBillRowProps = {
  expense: SharedExpense
  onOpen: () => void
  /** In place of who paid and how it was split. */
  line?: string
  /** What a bill that is not saved yet waits for, in place of the whole line. */
  saving?: string | null
}

/** A shared bill in a list: its category's icon, who paid and how, the amount and who owes what. */
export const MoneyBillRow = ({ expense, onOpen, line, saving }: MoneyBillRowProps) => {
  const { data } = useMoneyStore()
  const { me, partner, nameOf } = useMoneyNames()
  const category = data.usCategories.find(({ id }) => id === expense.categoryId) ?? null
  const isMine = expense.paidBy === me.id
  const owedCents = isMine ? expense.otherOwesCents : -expense.otherOwesCents
  const payer = `${nameOf(expense.paidBy)} paid`
  const abroad = expense.overseas
    ? ` · ${formatOverseas(expense.overseas)}${expense.overseas.isEstimate ? ', estimate' : ''}`
    : ''
  const words = category
    ? (line ?? `${payer} · ${shareWords(splitKindOf(expense, me.id))}`)
    : `${line ?? payer} · ${UNSORTED_NAME}`
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left outline-none focus-visible:bg-accent active:bg-accent"
    >
      <MoneyCategoryIcon category={category} />
      {/* Two lines and not two columns: what is owed is the longest, and would cut the name. */}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-baseline justify-between gap-3">
          <span className="line-clamp-3 min-w-0 break-words">{expense.description}</span>{' '}
          <span className="shrink-0 font-semibold">{exact(expense.amountCents)}</span>
        </span>{' '}
        <span className="flex items-baseline justify-between gap-3 type-caption">
          <span className="min-w-0">
            {saving ? <span className="text-(--app-link)">{saving}</span> : words + abroad}
            {(saving || category) && (
              <span className="sr-only"> · {category?.name ?? UNSORTED_NAME}</span>
            )}
          </span>{' '}
          <span className="shrink-0">
            {expense.settledBy ? 'Settled' : owedWords(owedCents, partner?.name ?? 'they')}
          </span>
        </span>
      </span>
    </button>
  )
}
