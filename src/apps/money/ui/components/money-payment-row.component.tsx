'use client'

import { CheckIcon, ChevronDownIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/lib/ui/button'
import { ListRow } from '@/lib/ui/list-row'
import { formatMoney } from '../../domain/money-amount.entity'
import { dayLabel } from '../../domain/money-month.entity'

/** A bill that a payment settled. */
export type SettledRow = {
  id: string
  title: string
  subtitle: string
  amount: ReactNode
  onOpen: () => void
}

type MoneyPaymentRowProps = {
  /** Who paid whom. */
  title: string
  amountCents: number
  /** `YYYY-MM-DD`. */
  paidOn: string
  settled: readonly SettledRow[]
  isBusy: boolean
  onUndo: () => void
}

/** A payment. Tap it for the bills it settled, which can still be changed, and to undo it. */
export const MoneyPaymentRow = ({
  title,
  amountCents,
  paidOn,
  settled,
  isBusy,
  onUndo,
}: MoneyPaymentRowProps) => {
  const amount = formatMoney(amountCents, { exact: true })
  const bills = settled.length === 1 ? '1 bill' : `${settled.length} bills`
  return (
    <details className="group -mx-4">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2 outline-none focus-visible:bg-accent [&::-webkit-details-marker]:hidden">
        <CheckIcon aria-hidden className="size-5 shrink-0 text-primary" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate">{amountCents === 0 ? 'Settled, nothing to pay' : title}</span>
          <span className="type-caption">
            {dayLabel(paidOn)}
            {settled.length > 0 && ` · ${bills}`}
          </span>
        </span>
        <span className="font-semibold">{amount}</span>
        <ChevronDownIcon
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground group-open:rotate-180"
        />
      </summary>
      <div className="flex flex-col pb-2 pl-8">
        {settled.length > 0 && (
          <ul aria-label="Settled with it" className="flex flex-col">
            {settled.map(({ id, title: name, subtitle, amount: cents, onOpen }) => (
              <li key={id}>
                <ListRow asChild title={name} subtitle={subtitle} isSubtitleWhole trailing={cents}>
                  <button type="button" onClick={onOpen} />
                </ListRow>
              </li>
            ))}
          </ul>
        )}
        <Button
          variant="ghost"
          className="self-start px-4 text-sm text-primary"
          disabled={isBusy}
          aria-label={`Undo the payment of ${amount}`}
          onClick={onUndo}
        >
          Undo this payment
        </Button>
      </div>
    </details>
  )
}
