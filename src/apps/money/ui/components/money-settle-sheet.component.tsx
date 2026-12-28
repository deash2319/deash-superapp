'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { centsToInput, formatMoney, toCents } from '../../domain/money-amount.entity'
import { toDayKey } from '../../domain/money-month.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError } from './money-form.component'

type MoneySettleSheetProps = { open: boolean; onClose: () => void }

/**
 * Records that whoever owes paid the other back. It moves no money: you pay with PayNow in
 * your bank's app, then record it here so the balance goes down.
 */
export const MoneySettleSheet = ({ open, onClose }: MoneySettleSheetProps) => {
  const { data, today, run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const { partner } = useMoneyNames()
  const [error, setError] = useState('')
  const owed = Math.abs(data.balanceCents)
  const other = partner?.name ?? 'your partner'
  const direction = data.balanceCents > 0 ? `${other} paid you back` : `You paid ${other} back`

  const close = () => {
    setError('')
    onClose()
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name) ?? '')
    const amountCents = toCents(read('amount'))
    if (amountCents === null || amountCents <= 0 || amountCents > owed) {
      return setError(`Enter an amount from $0.01 to ${formatMoney(owed, { exact: true })}.`)
    }
    const result = await once(() =>
      run(
        (app) =>
          app.settleUp({ amountCents, settledOn: read('settledOn'), note: read('note') || null }),
        amountCents === owed ? 'All settled' : 'Payment recorded',
      ),
    )
    if (result?.ok) close()
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(isOpen) => !isOpen && close()}
      title="Settle up"
      description="Pay with PayNow in your bank's app, then record it here. This does not move money."
    >
      {open && (
        <form onSubmit={save} className="flex flex-col gap-3">
          <p className="font-medium">{direction}</p>
          <div className="flex gap-3">
            <MoneyField label="Amount">
              <Input name="amount" inputMode="decimal" defaultValue={centsToInput(owed)} />
            </MoneyField>
            <MoneyField label="Date">
              <Input name="settledOn" type="date" defaultValue={toDayKey(today)} />
            </MoneyField>
          </div>
          <MoneyField label="Note (optional)">
            <Input name="note" defaultValue="PayNow" autoComplete="off" />
          </MoneyField>
          <MoneyFormError message={error} />
          <Button type="submit" size="block" disabled={isBusy}>
            Record payment
          </Button>
        </form>
      )}
    </Sheet>
  )
}
