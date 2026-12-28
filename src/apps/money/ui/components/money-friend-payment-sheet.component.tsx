'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { centsToInput, formatMoney, toCents } from '../../domain/money-amount.entity'
import type { FriendBill, FriendShare } from '../../domain/money-friend.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError } from './money-form.component'

/** The friend whose payment is being recorded, or null when the sheet is closed. */
export type FriendPaymentTarget = { billId: string; shareId: string } | null

type MoneyFriendPaymentSheetProps = { target: FriendPaymentTarget; onClose: () => void }

type PaymentFormProps = { bill: FriendBill; share: FriendShare; onDone: () => void }

const PaymentForm = ({ bill, share, onDone }: PaymentFormProps) => {
  const { run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')

  const record = async (paidCents: number) => {
    setError('')
    const result = await once(() =>
      run(
        (app) =>
          app.recordFriendPayment({
            billId: bill.id,
            shareId: share.id,
            paidCents,
            wasPaidCents: share.paidCents,
          }),
        paidCents >= share.owesCents ? `${share.name} has paid it all` : 'Payment saved',
      ),
    )
    if (result?.ok) onDone()
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const paidCents = toCents(String(new FormData(event.currentTarget).get('paid') ?? ''))
    if (paidCents === null || paidCents < 0) {
      return setError('Enter everything they have paid so far, or 0.')
    }
    return record(paidCents)
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      {share.paidCents < share.owesCents && (
        <Button
          type="button"
          size="block"
          disabled={isBusy}
          onClick={() => record(share.owesCents)}
        >
          Paid all {formatMoney(share.owesCents, { exact: true })}
        </Button>
      )}
      <MoneyField label="Paid so far, in total">
        <Input
          name="paid"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          defaultValue={share.paidCents === 0 ? '' : centsToInput(share.paidCents)}
        />
      </MoneyField>
      <p className="type-caption">
        Add up all their payments. Put 0 if they have not paid after all.
      </p>
      <MoneyFormError message={error} />
      <Button type="submit" variant="secondary" size="block" disabled={isBusy}>
        Save amount
      </Button>
    </form>
  )
}

/** Records what one friend has paid back so far. It moves no money. */
export const MoneyFriendPaymentSheet = ({ target, onClose }: MoneyFriendPaymentSheetProps) => {
  const { data } = useMoneyStore()
  const { me, nameOf } = useMoneyNames()
  // Read from the newest data, so a payment recorded meanwhile shows here.
  const bill = [...data.friends.open, ...data.friends.collected].find(
    ({ id }) => id === target?.billId,
  )
  const share = bill?.people.find(({ id }) => id === target?.shareId)
  const isOpen = bill !== undefined && share !== undefined
  const to = bill?.owedTo === me.id ? 'you' : nameOf(bill?.owedTo ?? '')
  return (
    <Sheet
      open={isOpen}
      onOpenChange={(next) => !next && onClose()}
      title={share?.name ?? ''}
      description={
        isOpen
          ? `Owes ${to} ${formatMoney(share.owesCents, { exact: true })} for ${bill.description}.`
          : undefined
      }
    >
      {isOpen && (
        <PaymentForm
          key={`${share.id}-${share.paidCents}`}
          bill={bill}
          share={share}
          onDone={onClose}
        />
      )}
    </Sheet>
  )
}
