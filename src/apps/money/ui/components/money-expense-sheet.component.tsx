'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { centsToInput, formatMoney, toCents } from '../../domain/money-amount.entity'
import { toDayKey } from '../../domain/money-month.entity'
import { splitModeOf, type SharedExpense } from '../../domain/money-shared-expense.entity'
import { KEEP_ITEMS, type SplitMode } from '../../domain/money.constants'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError, moneySelectClass } from './money-form.component'

/** The shared bill being edited, `'new'` for a new one, or null when the sheet is closed. */
export type ExpenseSheetTarget = SharedExpense | 'new' | null

type MoneyExpenseSheetProps = { target: ExpenseSheetTarget; onClose: () => void }

/** How each split reads, from whoever paid: the other person owes half, all, nothing or a set amount. */
const splitLabels = (other: string): Record<SplitMode, string> => ({
  half: 'Split in half',
  'all-theirs': `All for ${other}`,
  'all-mine': 'All for whoever paid',
  custom: `${other} owes a set amount`,
})

const countItems = (count: number) => (count === 1 ? '1 item' : `${count} items`)

type ExpenseFormProps = { editing: SharedExpense | null; onDone: () => void }

const ExpenseForm = ({ editing, onDone }: ExpenseFormProps) => {
  const { data, today, run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const { me, partner } = useMoneyNames()
  const [mode, setMode] = useState<SplitMode>(editing ? splitModeOf(editing) : 'half')
  const [error, setError] = useState('')
  // An itemised bill keeps its items unless someone asks to split it another way.
  const [isResplitting, setIsResplitting] = useState(false)
  const itemised = editing && editing.items.length > 0 && !isResplitting ? editing : null
  const other = partner?.name ?? 'the other person'

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name) ?? '')
    const amountCents = itemised ? itemised.amountCents : toCents(read('amount'))
    const customCents = mode === 'custom' && !itemised ? toCents(read('custom')) : 0
    if (read('description').trim() === '') return setError('Say what it was.')
    if (amountCents === null || amountCents <= 0) return setError('Enter an amount above $0.')
    if (customCents === null || customCents < 0 || customCents > amountCents) {
      return setError('The set amount has to be between $0 and the total.')
    }
    const result = await once(() =>
      run(
        (app) =>
          app.saveSharedExpense({
            id: editing?.id ?? null,
            spentOn: read('spentOn'),
            description: read('description'),
            amountCents,
            categoryId: read('categoryId') || null,
            paidBy: read('paidBy'),
            splitMode: itemised ? KEEP_ITEMS : mode,
            customCents,
            note: read('note') || null,
          }),
        'Saved to Us',
      ),
    )
    if (result?.ok) onDone()
  }

  const dropItems = () => {
    if (!editing) return
    const items = countItems(editing.items.length)
    const question = `Split this bill another way? Saving then removes its ${items}, service and GST.`
    if (window.confirm(question)) setIsResplitting(true)
  }

  const remove = async () => {
    if (!editing || !window.confirm('Delete this shared expense for both of you?')) return
    const result = await once(() => run((app) => app.deleteSharedExpense(editing.id), 'Deleted'))
    if (result?.ok) onDone()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <MoneyField label="What was it">
        <Input name="description" defaultValue={editing?.description ?? ''} autoComplete="off" />
      </MoneyField>
      <div className="flex gap-3">
        {!itemised && (
          <MoneyField label="Amount">
            <Input
              name="amount"
              inputMode="decimal"
              placeholder="0.00"
              defaultValue={editing ? centsToInput(editing.amountCents) : ''}
            />
          </MoneyField>
        )}
        <MoneyField label="Date">
          <Input name="spentOn" type="date" defaultValue={editing?.spentOn ?? toDayKey(today)} />
        </MoneyField>
      </div>
      <div className="flex gap-3">
        <MoneyField label="Paid by">
          <select
            name="paidBy"
            defaultValue={editing?.paidBy ?? me.id}
            className={moneySelectClass}
          >
            <option value={me.id}>You</option>
            {partner && <option value={partner.id}>{partner.name}</option>}
          </select>
        </MoneyField>
        <MoneyField label="Category">
          <select
            name="categoryId"
            defaultValue={editing?.categoryId ?? ''}
            className={moneySelectClass}
          >
            <option value="">No category</option>
            {data.usCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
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
        <>
          <MoneyField label="Split">
            <select
              name="splitMode"
              value={mode}
              onChange={(event) => setMode(event.target.value as SplitMode)}
              className={moneySelectClass}
            >
              {Object.entries(splitLabels(other)).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </MoneyField>
          {mode === 'custom' && (
            <MoneyField label="What the other person owes">
              <Input
                name="custom"
                inputMode="decimal"
                placeholder="0.00"
                defaultValue={editing ? centsToInput(editing.otherOwesCents) : ''}
              />
            </MoneyField>
          )}
        </>
      )}
      <MoneyField label="Note (optional)">
        <Input name="note" defaultValue={editing?.note ?? ''} autoComplete="off" />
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
