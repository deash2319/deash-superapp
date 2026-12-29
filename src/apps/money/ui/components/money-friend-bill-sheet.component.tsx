'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { centsToInput } from '../../domain/money-amount.entity'
import { readFriends, type FriendForm } from '../../domain/money-friend-draft.entity'
import { totalOfBill, type FriendBill } from '../../domain/money-friend.entity'
import { toDayKey } from '../../domain/money-month.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError } from './money-form.component'
import { MoneyFriendFields, newFriendRow } from './money-friend-fields.component'

/** The bill being edited, `'new'` for a new one, or null when the sheet is closed. */
export type FriendBillSheetTarget = FriendBill | 'new' | null

type MoneyFriendBillSheetProps = { target: FriendBillSheetTarget; onClose: () => void }

/** The form a bill opens with: its own people, or one empty line to start from. */
export const friendFormOf = (editing: FriendBill | null): FriendForm => {
  if (!editing) return { total: '', isEven: true, rows: [newFriendRow()] }
  return {
    total: editing.people.length > 0 ? centsToInput(totalOfBill(editing)) : '',
    isEven: editing.people.length === 0,
    rows: editing.people.map(({ id, name, owesCents, paidCents }) => ({
      id,
      name,
      owes: centsToInput(owesCents),
      paid: '',
      paidBefore: paidCents,
    })),
  }
}

type FriendBillFormProps = { editing: FriendBill | null; onDone: () => void }

const FriendBillForm = ({ editing, onDone }: FriendBillFormProps) => {
  const { today, run } = useMoneyStore()
  const { me, partner } = useMoneyNames()
  const { isBusy, once } = useOneAtATime()
  // Made once per open form, so sending it again never adds the bill twice.
  const [id] = useState(() => editing?.id ?? crypto.randomUUID())
  const [form, setForm] = useState<FriendForm>(() => friendFormOf(editing))
  const [error, setError] = useState('')

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const read = (name: string) => String(data.get(name) ?? '')
    if (read('description').trim() === '') return setError('Say what it was.')
    const friends = readFriends(form)
    if (!friends.ok) return setError(friends.message)
    setError('')
    const result = await once(() =>
      run(
        (app) =>
          app.saveFriendBill({
            id,
            isNew: editing === null,
            owedTo: read('owedTo'),
            spentOn: read('spentOn'),
            description: read('description'),
            note: read('note') || null,
            people: friends.people,
          }),
        'Saved',
      ),
    )
    if (result?.ok) onDone()
  }

  const remove = async () => {
    if (!editing) return
    const question = `Delete ${editing.description}, and who paid what, for both of you?`
    if (!window.confirm(question)) return
    const result = await once(() => run((app) => app.deleteFriendBill(editing.id), 'Deleted'))
    if (result?.ok) onDone()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <MoneyField label="What was it">
        <Input name="description" defaultValue={editing?.description ?? ''} autoComplete="off" />
      </MoneyField>
      <div className="flex gap-3">
        <MoneyField label="Amount to collect">
          <Input
            inputMode="decimal"
            placeholder="0.00"
            autoComplete="off"
            value={form.total}
            onChange={({ target }) => setForm({ ...form, total: target.value })}
          />
        </MoneyField>
        <MoneyField label="Date">
          <Input name="spentOn" type="date" defaultValue={editing?.spentOn ?? toDayKey(today)} />
        </MoneyField>
      </div>
      <p className="type-caption">Leave out your own share: this is only what friends pay back.</p>
      <MoneyField label="Who gets the money">
        <Select name="owedTo" defaultValue={editing?.owedTo ?? me.id} className="h-11">
          <option value={me.id}>You</option>
          {partner && <option value={partner.id}>{partner.name}</option>}
        </Select>
      </MoneyField>
      <MoneyFriendFields value={form} onChange={setForm} />
      <MoneyField label="Note (optional)">
        <Input name="note" defaultValue={editing?.note ?? ''} autoComplete="off" />
      </MoneyField>
      <MoneyFormError message={error} />
      <Button type="submit" size="block" disabled={isBusy}>
        Save
      </Button>
      {editing && (
        <Button
          type="button"
          variant="ghost"
          className="text-destructive"
          disabled={isBusy}
          onClick={remove}
        >
          Delete
        </Button>
      )}
    </form>
  )
}

/** Add or correct money friends owe one of you. Both of you see it. */
export const MoneyFriendBillSheet = ({ target, onClose }: MoneyFriendBillSheetProps) => {
  const { partner } = useMoneyNames()
  const editing = target === 'new' ? null : target
  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={editing ? 'Edit money to collect' : 'Add money to collect'}
      description={
        partner
          ? `You and ${partner.name} both see this. Your friends do not.`
          : 'Only you see this.'
      }
    >
      {target !== null && (
        <FriendBillForm key={editing?.id ?? 'new'} editing={editing} onDone={onClose} />
      )}
    </Sheet>
  )
}
