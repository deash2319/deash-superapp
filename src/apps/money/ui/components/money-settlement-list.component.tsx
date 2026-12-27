'use client'

import { Trash2Icon } from 'lucide-react'
import { Button } from '@/lib/ui/button'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { formatMoney } from '../../domain/money-amount.entity'
import { dayLabel } from '../../domain/money-month.entity'
import type { Settlement } from '../../domain/money-shared-expense.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'

type MoneySettlementListProps = { settlements: readonly Settlement[] }

/** What was paid back between the two of you. Either of you can remove one recorded by mistake. */
export const MoneySettlementList = ({ settlements }: MoneySettlementListProps) => {
  const { run } = useMoneyStore()
  const { nameOf } = useMoneyNames()
  const { isBusy, once } = useOneAtATime()

  const lineFor = ({ settledOn, fromId, toId, amountCents }: Settlement) => {
    const to = nameOf(toId) === 'You' ? 'you' : nameOf(toId)
    return `${dayLabel(settledOn)}: ${nameOf(fromId)} paid ${to} ${formatMoney(amountCents, { exact: true })}`
  }

  const remove = async (settlement: Settlement) => {
    const question = `Remove "${lineFor(settlement)}"? What is owed goes back up by that much.`
    if (!window.confirm(question)) return
    await once(() => run((app) => app.deleteSettlement(settlement.id), 'Payment removed'))
  }

  return (
    <ul className="flex flex-col text-sm">
      {settlements.map((settlement) => (
        <li key={settlement.id} className="flex items-center justify-between gap-2">
          <span>{lineFor(settlement)}</span>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Remove ${lineFor(settlement)}`}
            disabled={isBusy}
            onClick={() => remove(settlement)}
          >
            <Trash2Icon aria-hidden />
          </Button>
        </li>
      ))}
    </ul>
  )
}
