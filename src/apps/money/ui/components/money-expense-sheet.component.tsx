'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { versionOf } from '../../domain/money-bill-version.entity'
import { centsToInput, formatMoney, toCents } from '../../domain/money-amount.entity'
import { isDayKey, monthLabel, monthOfDay, toDayKey } from '../../domain/money-month.entity'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import {
  readSplit,
  savedSplit,
  startingSplit,
  type SplitDraft,
} from '../../domain/money-split-draft.entity'
import { KEEP_ITEMS, MAX_DESCRIPTION_LENGTH, NOTE_MAX_LENGTH } from '../../domain/money.constants'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { useOwesLine } from './money-expense-list.component'
import { MoneyField, MoneyFormError } from './money-form.component'
import { MoneySplitFields } from './money-split-fields.component'
import { MoneyUnsentNotice } from './money-unsent-notice.component'

/** The shared bill being edited, `'new'` for a new one, or null when the sheet is closed. */
export type ExpenseSheetTarget = SharedExpense | 'new' | null

type MoneyExpenseSheetProps = { target: ExpenseSheetTarget; onClose: () => void }

const countItems = (count: number) => (count === 1 ? '1 item' : `${count} items`)

type ExpenseFormProps = { editing: SharedExpense | null; onDone: () => void }

const ExpenseForm = ({ editing, onDone }: ExpenseFormProps) => {
  const { data, month, today, run, queue, saveBill, retryBill, discardBill } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const { me, partner } = useMoneyNames()
  const owesLine = useOwesLine()
  const [amount, setAmount] = useState(editing ? centsToInput(editing.amountCents) : '')
  const [paidBy, setPaidBy] = useState(editing?.paidBy ?? me.id)
  const [categoryId, setCategoryId] = useState(() => {
    // One removed since is no longer there to pick, and a bill filed under it is refused.
    const isThere = data.usCategories.some(({ id }) => id === editing?.categoryId)
    return isThere ? (editing?.categoryId ?? '') : ''
  })
  // Null follows the category's usual split. Once it is changed by hand, or the bill was logged
  // before, a new category leaves it alone.
  const [ownSplit, setOwnSplit] = useState<SplitDraft | null>(
    editing ? savedSplit(editing, me.id) : null,
  )
  const category = data.usCategories.find(({ id }) => id === categoryId) ?? null
  const split = ownSplit ?? startingSplit(category, me.id)
  const [error, setError] = useState('')
  // Made once, so a second tap on Save sends the same bill and not another one.
  const [id] = useState(() => editing?.id ?? crypto.randomUUID())
  // An itemised bill keeps its items unless someone asks to split it another way.
  const [isResplitting, setIsResplitting] = useState(false)
  const itemised = editing && editing.items.length > 0 && !isResplitting ? editing : null

  const unsent = queue.find(({ draft, state }) => draft.id === id && state !== 'saved')
  /** The bill as it is in the database, which the other person may have changed since. */
  const current = data.us.expenses.find((expense) => expense.id === id) ?? null

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name) ?? '')
    const amountCents = itemised ? itemised.amountCents : toCents(amount)
    if (read('description').trim() === '') return setError('Say what it was.')
    if (amountCents === null || amountCents <= 0) return setError('Enter an amount above $0.')
    const spentOn = read('spentOn')
    if (!isDayKey(spentOn)) return setError('Pick a date.')
    const reading = itemised ? null : readSplit(split, { amountCents, paidBy, meId: me.id })
    if (reading && !reading.ok) return setError(reading.message)
    // Shown in the list at once and sent in the background, so the form never waits.
    const opened = unsent?.error === 'changed-meanwhile' ? current : editing
    saveBill(
      {
        id,
        isNew: editing === null,
        spentOn,
        description: read('description'),
        amountCents,
        categoryId: categoryId || null,
        paidBy,
        splitMode: reading ? reading.mode : KEEP_ITEMS,
        customCents: reading?.customCents ?? 0,
        percentSplit: reading?.percentSplit ?? null,
        note: read('note') || null,
      },
      opened ? versionOf(opened) : undefined,
    )
    const savedMonth = monthOfDay(spentOn)
    if (savedMonth !== month) toast(`Saving it in ${monthLabel(savedMonth, today)}`)
    onDone()
  }

  const dropItems = () => {
    if (!editing) return
    const items = countItems(editing.items.length)
    const question = `Split this bill another way? Saving then removes its ${items}, service and GST.`
    if (window.confirm(question)) setIsResplitting(true)
  }

  const remove = async () => {
    if (!editing || !window.confirm('Delete this shared expense for both of you?')) return
    if (unsent?.draft.isNew) {
      discardBill(id)
      return onDone()
    }
    const result = await once(() => run((app) => app.deleteSharedExpense(id), 'Deleted'))
    // Already gone is as good as deleted; an edit of it that waits here has nothing left to change.
    if (!result?.ok && result?.error !== 'not-found') return
    discardBill(id)
    onDone()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      {unsent?.state === 'refused' && (
        <MoneyUnsentNotice
          error={unsent.error}
          partnerName={partner?.name ?? 'The other person'}
          theirs={
            current && `${formatMoney(current.amountCents, { exact: true })}. ${owesLine(current)}`
          }
          isNew={unsent.draft.isNew}
          onRetry={() => {
            retryBill(id, current ? versionOf(current) : undefined)
            onDone()
          }}
          onDiscard={() => {
            discardBill(id)
            onDone()
          }}
        />
      )}
      <MoneyField label="What was it">
        <Input
          name="description"
          defaultValue={editing?.description ?? ''}
          maxLength={MAX_DESCRIPTION_LENGTH}
          autoComplete="off"
        />
      </MoneyField>
      <div className="flex gap-3">
        {!itemised && (
          <MoneyField label="Amount">
            <Input
              autoComplete="off"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={({ target }) => setAmount(target.value)}
            />
          </MoneyField>
        )}
        <MoneyField label="Date">
          <Input name="spentOn" type="date" defaultValue={editing?.spentOn ?? toDayKey(today)} />
        </MoneyField>
      </div>
      <div className="flex gap-3">
        <MoneyField label="Paid by">
          <Select
            value={paidBy}
            onChange={({ target }) => setPaidBy(target.value)}
            className="h-11"
          >
            <option value={me.id}>You</option>
            {partner && <option value={partner.id}>{partner.name}</option>}
          </Select>
        </MoneyField>
        <MoneyField label="Category">
          <Select
            value={categoryId}
            onChange={({ target }) => setCategoryId(target.value)}
            className="h-11"
          >
            <option value="">No category</option>
            {data.usCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </MoneyField>
      </div>
      {itemised ? (
        <div className="flex flex-col gap-2 rounded-lg bg-secondary p-3 text-sm">
          <p>
            Split by {countItems(itemised.items.length)}:{' '}
            {formatMoney(itemised.amountCents, { exact: true })} in all, with{' '}
            {itemised.servicePercent ?? 0}% service and {itemised.gstPercent ?? 0}% GST. Your
            changes here keep them.
          </p>
          <Button type="button" variant="ghost" onClick={dropItems}>
            Change the amount or split
          </Button>
        </div>
      ) : (
        <MoneySplitFields
          value={split}
          onChange={setOwnSplit}
          amountCents={toCents(amount)}
          paidBy={paidBy}
          category={category}
        />
      )}
      <MoneyField label="Note (optional)">
        <Input
          name="note"
          defaultValue={editing?.note ?? ''}
          maxLength={NOTE_MAX_LENGTH}
          autoComplete="off"
        />
      </MoneyField>
      <MoneyFormError message={error} />
      <Button type="submit" size="block" disabled={isBusy}>
        Save to Us
      </Button>
      {editing && (
        <Button
          type="button"
          variant="ghost"
          className="text-destructive"
          disabled={isBusy}
          onClick={remove}
        >
          Delete shared expense
        </Button>
      )}
    </form>
  )
}

/** Add or correct something one of you paid for both of you. Both of you see it in Us. */
export const MoneyExpenseSheet = ({ target, onClose }: MoneyExpenseSheetProps) => {
  const { partner } = useMoneyNames()
  const editing = target === 'new' ? null : target
  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={editing ? 'Edit shared expense' : 'Add shared expense'}
      description={`You and ${partner?.name ?? 'your partner'} both see this.`}
    >
      {target !== null && (
        <ExpenseForm key={editing?.id ?? 'new'} editing={editing} onDone={onClose} />
      )}
    </Sheet>
  )
}
