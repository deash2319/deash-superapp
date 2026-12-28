'use client'

import { PlusIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { formatMoney } from '../../domain/money-amount.entity'
import {
  shownOwes,
  sumLine,
  type FriendForm,
  type FriendRow,
} from '../../domain/money-friend-draft.entity'
import { MAX_FRIENDS_ON_BILL } from '../../domain/money.constants'
import { MoneyField } from './money-form.component'

export const newFriendRow = (): FriendRow => ({
  id: crypto.randomUUID(),
  name: '',
  owes: '',
  paid: '',
  paidBefore: null,
})

type MoneyFriendFieldsProps = { value: FriendForm; onChange: (form: FriendForm) => void }

/** The friends on a bill: a name each, what they owe, and what they have already paid. */
export const MoneyFriendFields = ({ value, onChange }: MoneyFriendFieldsProps) => {
  const { rows, isEven } = value
  const owes = shownOwes(value)
  const line = sumLine(value)

  const changeRow = (id: string, patch: Partial<FriendRow>) =>
    onChange({ ...value, rows: rows.map((row) => (row.id === id ? { ...row, ...patch } : row)) })

  // Typing one amount keeps the others as they show now, then stops sharing evenly.
  const typeOwes = (id: string, text: string) =>
    onChange({
      ...value,
      isEven: false,
      rows: rows.map((row, index) => ({
        ...row,
        owes: row.id === id ? text : (owes[index] ?? ''),
      })),
    })

  const remove = (row: FriendRow) => {
    const paid = row.paidBefore ?? 0
    const question = `Remove ${row.name}? They have paid ${formatMoney(paid, { exact: true })}.`
    if (paid > 0 && !window.confirm(question)) return
    onChange({ ...value, rows: rows.filter(({ id }) => id !== row.id) })
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="pb-2 type-heading">Who owes it</legend>
      {rows.map((row, index) => {
        const who = row.name.trim() || `person ${index + 1}`
        return (
          <div
            key={row.id}
            role="group"
            aria-label={`Person ${index + 1}`}
            className="flex flex-col gap-2 rounded-lg border p-3"
          >
            <div className="flex items-end gap-2">
              <MoneyField label="Name">
                <Input
                  value={row.name}
                  autoComplete="off"
                  onChange={({ target }) => changeRow(row.id, { name: target.value })}
                />
              </MoneyField>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${who}`}
                onClick={() => remove(row)}
              >
                <Trash2Icon aria-hidden />
              </Button>
            </div>
            <div className="flex gap-3">
              <MoneyField label="Owes">
                <Input
                  inputMode="decimal"
                  placeholder="0.00"
                  autoComplete="off"
                  value={owes[index] ?? ''}
                  onChange={({ target }) => typeOwes(row.id, target.value)}
                />
              </MoneyField>
              {row.paidBefore === null ? (
                <MoneyField label="Paid already">
                  <Input
                    inputMode="decimal"
                    placeholder="0.00"
                    autoComplete="off"
                    value={row.paid}
                    onChange={({ target }) => changeRow(row.id, { paid: target.value })}
                  />
                </MoneyField>
              ) : (
                <p className="flex-1 self-center type-caption">
                  Paid {formatMoney(row.paidBefore, { exact: true })} so far
                </p>
              )}
            </div>
          </div>
        )
      })}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={rows.length >= MAX_FRIENDS_ON_BILL}
          onClick={() => onChange({ ...value, rows: [...rows, newFriendRow()] })}
        >
          <PlusIcon aria-hidden />
          Add person
        </Button>
        {!isEven && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => onChange({ ...value, isEven: true })}
          >
            Share evenly
          </Button>
        )}
      </div>
      <p role="status" className="type-caption">
        {line ?? 'The amount is shared evenly until you change what someone owes.'}
      </p>
    </fieldset>
  )
}
