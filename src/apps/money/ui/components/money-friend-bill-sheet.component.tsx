'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { SheetAction } from '@/lib/ui/sheet-action'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { formatMoney } from '../../domain/money-amount.entity'
import { isSameFriendBill, type FriendBill } from '../../domain/money-friend.entity'
import {
  emptyFriendForm,
  friendFormOf,
  readFriendForm,
  withEveryone,
} from '../../domain/money-friend-form.entity'
import { dayLabel, toDayKey } from '../../domain/money-month.entity'
import { friendsFromTyped, type TypedFriend } from '../../domain/money-typed-friend.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError } from './money-form.component'
import { MoneyFriendDebts } from './money-friend-debts.component'
import { MoneyFriendSplitFields } from './money-friend-split-fields.component'

/** The bill being edited, `'new'` for a new one, or null when the sheet is closed. */
export type FriendBillSheetTarget = FriendBill | 'new' | null

type FriendBillFormProps = { editing: FriendBill | null; onDone: () => void }

const BillForm = ({ editing, onDone }: FriendBillFormProps) => {
  const { data, today, run } = useMoneyStore()
  const { me, partner } = useMoneyNames()
  const { isBusy, once } = useOneAtATime()
  const members = [me.id, ...(partner ? [partner.id] : [])]
  // Made once per open form, so sending it again never adds the bill twice.
  const [id] = useState(() => editing?.id ?? crypto.randomUUID())
  const [form, setForm] = useState(() =>
    editing ? friendFormOf(editing, members) : emptyFriendForm(me.id),
  )
  const [typed, setTyped] = useState<readonly TypedFriend[]>([])
  const [typing, setTyping] = useState<string | null>(null)
  const [error, setError] = useState('')
  // What a save is compared with, so it never writes over a change nobody here has seen.
  const [seen, setSeen] = useState(editing)

  const saved = data.friends.friends
  const everyone = [...saved, ...(friendsFromTyped(typed, saved, today) ?? [])]
  // Removed friends show only on the bills they are on already.
  const wasOn = editing ? [...friendFormOf(editing, members).present, editing.payer.id] : []
  const shown = everyone.filter((friend) => !friend.isRemoved || wasOn.includes(friend.id))
  const friendName = (friendId: string) =>
    everyone.find((friend) => friend.id === friendId)?.name ?? 'Someone'
  const payerOf = ({ payer }: FriendBill) =>
    payer.kind === 'friend' ? friendName(payer.id) : payer.id === me.id ? 'you' : partner?.name
  const reading = readFriendForm(form, members)
  const newest = data.friends.bills.find((bill) => bill.id === id)
  const isBehind = seen !== null && newest !== undefined && !isSameFriendBill(seen, newest)

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const read = (name: string) => String(fields.get(name) ?? '')
    if (read('description').trim() === '') return setError('Say what it was.')
    if (read('spentOn') === '') return setError('Pick the day it was.')
    if (typing?.trim()) return setError(`Tap Add to put ${typing.trim()} on the bill first.`)
    if (!reading.ok) return setError(reading.message)
    setError('')
    const isOn = (friendId: string) => form.present.includes(friendId) || form.payer.id === friendId
    const result = await once(() =>
      run(
        (app) =>
          app.saveFriendBill({
            ...reading.split,
            id,
            isNew: editing === null,
            spentOn: read('spentOn'),
            description: read('description'),
            note: read('note') || null,
            newFriends: typed.filter((friend) => isOn(friend.id)),
            seen,
          }),
        'Saved',
      ),
    )
    if (result?.ok) onDone()
  }

  const remove = async () => {
    if (!editing) return
    const question = `Delete ${editing.description} for both of you? Payments stay as they are.`
    if (!window.confirm(question)) return
    const result = await once(() => run((app) => app.deleteFriendBill(editing.id), 'Deleted'))
    if (result?.ok) onDone()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <MoneyField label="What was it">
        <Input name="description" defaultValue={editing?.description ?? ''} autoComplete="off" />
      </MoneyField>
      <MoneyField label="Amount (SGD)">
        <Input
          inputMode="decimal"
          placeholder="0.00"
          autoComplete="off"
          value={form.total}
          onChange={({ target }) => setForm({ ...form, total: target.value })}
        />
      </MoneyField>
      <MoneyFriendSplitFields
        value={form}
        onChange={setForm}
        friends={shown}
        groups={data.friends.groups}
        typing={typing}
        onTyping={setTyping}
        onNewFriend={(friend) => {
          setTyped([...typed, friend])
          setForm(withEveryone(form, [friend.id]))
        }}
      />
      <div className="flex gap-3">
        <MoneyField label="Date">
          <Input name="spentOn" type="date" defaultValue={editing?.spentOn ?? toDayKey(today)} />
        </MoneyField>
        <MoneyField label="Note (optional)">
          <Input name="note" defaultValue={editing?.note ?? ''} autoComplete="off" />
        </MoneyField>
      </div>
      {reading.ok && (
        <MoneyFriendDebts
          reading={reading}
          payer={form.payer}
          present={form.present}
          friendName={friendName}
        />
      )}
      <SheetAction
        after={
          editing && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              disabled={isBusy}
              onClick={remove}
            >
              Delete
            </Button>
          )
        }
      >
        {isBehind && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-lg border border-input p-3 text-sm"
          >
            <p>
              This bill was changed meanwhile: {newest.description},{' '}
              {newest.amountCents !== null &&
                `${formatMoney(newest.amountCents, { exact: true })}, `}
              {dayLabel(newest.spentOn)}, {payerOf(newest)} paid.
            </p>
            <Button type="button" variant="secondary" onClick={() => setSeen(newest)}>
              Keep what I typed
            </Button>
            <Button type="button" variant="ghost" onClick={onDone}>
              Keep theirs
            </Button>
          </div>
        )}
        <MoneyFormError message={error} />
        <Button type="submit" size="block" disabled={isBusy || isBehind}>
          Save
        </Button>
      </SheetAction>
    </form>
  )
}

type MoneyFriendBillSheetProps = { target: FriendBillSheetTarget; onClose: () => void }

/** Add or correct a bill with friends. Both of you see it. */
export const MoneyFriendBillSheet = ({ target, onClose }: MoneyFriendBillSheetProps) => {
  const { partner } = useMoneyNames()
  const editing = target === 'new' ? null : target
  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={editing ? 'Edit friends’ bill' : 'Add a friends’ bill'}
      description={
        partner ? `You and ${partner.name} both see it. Your friends do not.` : 'Only you see it.'
      }
    >
      {target !== null && (
        <BillForm key={editing?.id ?? 'new'} editing={editing} onDone={onClose} />
      )}
    </Sheet>
  )
}
