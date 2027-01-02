'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { centsToInput, formatMoney, toCents } from '../../domain/money-amount.entity'
import type { FriendAccount } from '../../domain/money-friend.entity'
import { toDayKey } from '../../domain/money-month.entity'
import { useFriendPayment } from '../hooks/use-money-friend-payment.hook'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError } from './money-form.component'

type PaymentFormProps = { account: FriendAccount; onDone: () => void }

/** What saving an amount does to what is open. */
const whatItDoes = (cents: number, whole: number) => {
  const exact = formatMoney(whole, { exact: true })
  if (cents === whole) return `This settles everything between you, ${exact}.`
  if (cents < whole) return `Part of ${exact}. It comes off what is left and settles no bill yet.`
  return `${formatMoney(cents - whole, { exact: true })} more than the ${exact} that is left. It settles no bill, and the rest is owed the other way.`
}

const PaymentForm = ({ account, onDone }: PaymentFormProps) => {
  const { today } = useMoneyStore()
  const { isBusy, record } = useFriendPayment(account)
  // Made once per open form, so sending it again never counts twice.
  const [id] = useState(() => crypto.randomUUID())
  const [error, setError] = useState('')
  const whole = Math.abs(account.netCents)
  const [typed, setTyped] = useState(() => centsToInput(whole))
  const typedCents = toCents(typed)

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (typedCents === null || typedCents <= 0) return setError('Enter how much was paid.')
    const paidOn = String(new FormData(event.currentTarget).get('paidOn') ?? '')
    if (paidOn === '') return setError('Pick the day it was paid.')
    setError('')
    if (await record({ id, amountCents: typedCents, paidOn })) onDone()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <div className="flex gap-3">
        <MoneyField label="Amount">
          <Input
            inputMode="decimal"
            autoComplete="off"
            value={typed}
            onChange={({ target }) => setTyped(target.value)}
          />
        </MoneyField>
        <MoneyField label="Date">
          <Input name="paidOn" type="date" defaultValue={toDayKey(today)} />
        </MoneyField>
      </div>
      <p role="status" className="min-h-8 type-caption">
        {typedCents !== null && typedCents > 0 && whatItDoes(typedCents, whole)}
      </p>
      <MoneyFormError message={error} />
      <Button type="submit" size="block" disabled={isBusy}>
        Save payment
      </Button>
    </form>
  )
}

type MoneyFriendPaymentSheetProps = {
  account: FriendAccount
  isOpen: boolean
  onClose: () => void
}

/** Records what a friend paid one of you, or the other way round. It moves no money. */
export const MoneyFriendPaymentSheet = ({
  account,
  isOpen,
  onClose,
}: MoneyFriendPaymentSheetProps) => {
  const { me, nameOf } = useMoneyNames()
  const { friend, memberId, netCents, open } = account
  const member = memberId === me.id ? 'you' : nameOf(memberId)
  const title =
    netCents > 0
      ? `${friend.name} paid ${member}`
      : `${memberId === me.id ? 'You' : member} paid ${friend.name}`
  return (
    <Sheet
      open={isOpen}
      onOpenChange={(next) => !next && onClose()}
      title={title}
      description="Money only keeps track of it. Nothing is sent."
    >
      {isOpen && (
        // What is owed changed while it was open: the form starts again from the new amount.
        <PaymentForm
          key={`${netCents} ${open.map(({ share }) => share.id).join()}`}
          account={account}
          onDone={onClose}
        />
      )}
    </Sheet>
  )
}
