'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { centsToInput, toCents } from '../../domain/money-amount.entity'
import { toDayKey } from '../../domain/money-month.entity'
import type { MoneyTransaction } from '../../domain/money-transaction.entity'
import type { TransactionKind } from '../../domain/money.constants'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError, moneySelectClass } from './money-form.component'

/** The charge being edited, `'new'` for a new one, or null when the sheet is closed. */
export type TransactionSheetTarget = MoneyTransaction | 'new' | null

type MoneyTransactionSheetProps = { target: TransactionSheetTarget; onClose: () => void }

const KIND_LABELS: Record<TransactionKind, string> = {
  spend: 'Spent',
  refund: 'Refund',
  income: 'Money in',
}

/** Add or correct one of your own charges. Only you ever see these. */
export const MoneyTransactionSheet = ({ target, onClose }: MoneyTransactionSheetProps) => {
  const { data, today, run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')
  const editing = target === 'new' ? null : target

  const close = () => {
    setError('')
    onClose()
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name) ?? '')
    const amountCents = toCents(read('amount'))
    if (read('description').trim() === '') return setError('Say what it was.')
    if (amountCents === null || amountCents <= 0) return setError('Enter an amount above $0.')
    const result = await once(() =>
      run(
        (app) =>
          app.saveTransaction({
            id: editing?.id ?? null,
            spentOn: read('spentOn'),
            description: read('description'),
            amountCents,
            kind: read('kind') as TransactionKind,
            categoryId: read('categoryId') || null,
            note: read('note') || null,
          }),
        'Saved',
      ),
    )
    if (result?.ok) close()
  }

  const remove = async () => {
    if (!editing || !window.confirm('Delete this charge?')) return
    const result = await once(() => run((app) => app.deleteTransaction(editing.id), 'Deleted'))
    if (result?.ok) close()
  }

  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
      title={editing ? 'Edit charge' : 'Add a charge'}
      description="Only you can see this."
    >
      {target !== null && (
        <form key={editing?.id ?? 'new'} onSubmit={save} className="flex flex-col gap-3">
          <MoneyField label="What was it">
            <Input
              name="description"
              defaultValue={editing?.description ?? ''}
              autoComplete="off"
            />
          </MoneyField>
          <div className="flex gap-3">
            <MoneyField label="Amount">
              <Input
                name="amount"
                inputMode="decimal"
                placeholder="0.00"
                defaultValue={editing ? centsToInput(editing.amountCents) : ''}
              />
            </MoneyField>
            <MoneyField label="Date">
              <Input
                name="spentOn"
                type="date"
                defaultValue={editing?.spentOn ?? toDayKey(today)}
              />
            </MoneyField>
          </div>
          <div className="flex gap-3">
            <MoneyField label="Type">
              <select
                name="kind"
                defaultValue={editing?.kind ?? 'spend'}
                className={moneySelectClass}
              >
                {Object.entries(KIND_LABELS).map(([kind, label]) => (
                  <option key={kind} value={kind}>
                    {label}
                  </option>
                ))}
              </select>
            </MoneyField>
            <MoneyField label="Category">
              <select
                name="categoryId"
                defaultValue={editing?.categoryId ?? ''}
                className={moneySelectClass}
              >
                <option value="">Sort it for me</option>
                {data.mineCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </MoneyField>
          </div>
          <MoneyField label="Note (optional)">
            <Input name="note" defaultValue={editing?.note ?? ''} autoComplete="off" />
          </MoneyField>
          <MoneyFormError message={error} />
          <Button type="submit" size="block" disabled={isBusy}>
            Save charge
          </Button>
          {editing && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              disabled={isBusy}
              onClick={remove}
            >
              Delete charge
            </Button>
          )}
        </form>
      )}
    </Sheet>
  )
}
