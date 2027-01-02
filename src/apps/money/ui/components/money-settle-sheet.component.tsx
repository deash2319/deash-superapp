'use client'

import { ArrowRightIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { centsToInput, formatMoney, toCents } from '../../domain/money-amount.entity'
import { dayOrToday, isDayKey, toDayKey } from '../../domain/money-month.entity'
import { useSettleUp } from '../hooks/use-money-settle-up.hook'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyAvatar } from './money-avatar.component'
import { MoneyFormError } from './money-form.component'
import { MoneyOptionRow } from './money-option-row.component'

const exact = (cents: number) => formatMoney(cents, { exact: true })

const SettleForm = ({ onSettled }: { onSettled: () => void }) => {
  const { data, today } = useMoneyStore()
  const { me, partner } = useMoneyNames()
  const { isBusy, settle } = useSettleUp()
  // Made once per open form, so sending it again never counts twice.
  const [id] = useState(() => crypto.randomUUID())
  const owed = Math.abs(data.balanceCents)
  const [typed, setTyped] = useState(() => centsToInput(owed))
  const [settledOn, setSettledOn] = useState(() => toDayKey(today))
  const [error, setError] = useState('')
  const count = data.review.openIds.length
  const bills = count === 1 ? '1 bill' : `${count} bills`
  const other = partner?.name ?? 'your partner'
  const isMineToPay = data.balanceCents < 0
  const who = isMineToPay ? `You pay ${other}` : `${other} pays you`

  const amountCents = owed === 0 ? 0 : toCents(typed)
  const isWhole = amountCents === owed
  const isPart = amountCents !== null && amountCents > 0 && amountCents < owed
  const mine = <MoneyAvatar name={me.name} tone="me" className="size-10" />
  const theirs = <MoneyAvatar name={other} className="size-10" />

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (amountCents === null || (!isWhole && !isPart)) {
      return setError(`Enter an amount from $0.01 to ${exact(owed)}.`)
    }
    if (!isDayKey(settledOn)) return setError('Pick the day it was paid.')
    setError('')
    if (await settle({ id, amountCents, settledOn })) onSettled()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="flex items-center gap-4">
          {isMineToPay ? mine : theirs}
          <ArrowRightIcon aria-hidden className="size-5 text-muted-foreground" />
          {isMineToPay ? theirs : mine}
        </div>
        <p className="text-3xl font-semibold tracking-tight">{exact(amountCents ?? owed)}</p>
        <p role="status" className="type-caption">
          {owed === 0
            ? `Your ${bills} cancel out, so nobody pays.`
            : isPart
              ? `${who}. It is part of ${exact(owed)}, so it settles no bill yet.`
              : `${who}${count > 0 ? `, for ${bills}` : ''}`}
        </p>
      </div>
      <div className="flex flex-col border-t">
        {owed > 0 && (
          <MoneyOptionRow label="Amount" value={isWhole ? 'All of it' : `$${typed}`}>
            <Input
              aria-label="Amount"
              inputMode="decimal"
              autoComplete="off"
              value={typed}
              onChange={({ target }) => setTyped(target.value)}
            />
          </MoneyOptionRow>
        )}
        <MoneyOptionRow label="Date" value={dayOrToday(settledOn, today)}>
          <Input
            aria-label="Date"
            type="date"
            value={settledOn}
            onChange={({ target }) => setSettledOn(target.value)}
          />
        </MoneyOptionRow>
      </div>
      <MoneyFormError message={error} />
      <Button type="submit" size="block" disabled={isBusy}>
        {isPart ? 'Save part payment' : 'Mark as settled'}
      </Button>
    </form>
  )
}

type MoneySettleSheetProps = { isOpen: boolean; onClose: () => void; onSettled: () => void }

/**
 * Records that whoever owes paid the other back. It moves no money: you pay in your bank's app,
 * then mark it here.
 */
export const MoneySettleSheet = ({ isOpen, onClose, onSettled }: MoneySettleSheetProps) => {
  const { balanceCents, review } = useMoneyStore().data
  return (
    <Sheet
      open={isOpen}
      onOpenChange={(next) => !next && onClose()}
      title="Settle up"
      description="Pay in your bank app first. This only records it."
    >
      {isOpen && (
        // What is owed changed while it was open: the form starts again from the new amount.
        <SettleForm key={`${balanceCents} ${review.openIds.join()}`} onSettled={onSettled} />
      )}
    </Sheet>
  )
}
