'use client'

import { PlusIcon, Trash2Icon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { Input } from '@/lib/ui/input'
import { formatMoney } from '../../domain/money-amount.entity'
import { dayOrToday } from '../../domain/money-month.entity'
import {
  readItems,
  withDiscount,
  withLine,
  withNewLine,
  withoutLine,
  type ScanForm,
} from '../../domain/money-scan-form.entity'
import { MAX_DESCRIPTION_LENGTH, MAX_ITEM_NAME_LENGTH } from '../../domain/money.constants'
import type { BillPerson } from '../hooks/use-money-bill-people.hook'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField } from './money-form.component'
import { MoneyOptionRow } from './money-option-row.component'
import { MoneyWhoPaid } from './money-who-paid.component'

const exact = (cents: number) => formatMoney(cents, { exact: true })

type MoneyScanCheckProps = {
  form: ScanForm
  onChange: (form: ScanForm) => void
  people: readonly BillPerson[]
  /** The people to tap on or off. */
  whoWasThere: ReactNode
}

/** A receipt's place, day, people, payer and items, to check against the paper. */
export const MoneyScanCheck = ({ form, onChange, people, whoWasThere }: MoneyScanCheckProps) => {
  const { today } = useMoneyStore()
  const reading = readItems(form)
  // You can pay for something you were not there for, so you stay in the list.
  const payers = people.filter(
    ({ id, isMe }) => isMe || form.present.includes(id) || id === form.payer.id,
  )
  const rates = `${form.service.trim() || 0}% service, ${form.gst.trim() || 0}% GST`

  return (
    <div className="flex flex-col gap-5">
      <MoneyField label="Where">
        <Input
          value={form.description}
          maxLength={MAX_DESCRIPTION_LENGTH}
          placeholder="Restaurant or shop"
          autoComplete="off"
          onChange={({ target }) => onChange({ ...form, description: target.value })}
        />
      </MoneyField>
      {whoWasThere}
      <MoneyWhoPaid
        people={payers}
        value={form.payer.id}
        onChange={(id) => {
          const payer = people.find((person) => person.id === id)
          if (payer) onChange({ ...form, payer: { kind: payer.kind, id } })
        }}
      />

      <Card
        as="section"
        aria-labelledby="money-scan-items"
        isDense
        className="flex flex-col gap-2 p-4"
      >
        <h2 id="money-scan-items" className="type-caption">
          Items
        </h2>
        <ul className="flex flex-col gap-2">
          {form.lines.map(({ id, name, amount }, index) => (
            <li key={id} className="flex items-center gap-1">
              <Input
                aria-label={`Item ${index + 1}`}
                value={name}
                maxLength={MAX_ITEM_NAME_LENGTH}
                placeholder="Item"
                autoComplete="off"
                className="min-w-0 flex-1"
                onChange={({ target }) => onChange(withLine(form, id, { name: target.value }))}
              />
              <Input
                aria-label={`Item ${index + 1} price`}
                value={amount}
                inputMode="decimal"
                placeholder="0.00"
                autoComplete="off"
                className="w-24 text-right"
                onChange={({ target }) => onChange(withLine(form, id, { amount: target.value }))}
              />
              <Button
                variant="ghost"
                size="icon"
                className="-mr-3"
                aria-label={`Remove item ${index + 1}`}
                onClick={() => onChange(withoutLine(form, id))}
              >
                <Trash2Icon aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
        <div className="-mx-3 flex flex-wrap justify-between">
          <Button
            variant="ghost"
            className="px-3 text-sm text-primary"
            onClick={() => onChange(withNewLine(form, crypto.randomUUID()))}
          >
            <PlusIcon aria-hidden />
            Add item
          </Button>
          <Button
            variant="ghost"
            className="px-3 text-sm text-primary"
            onClick={() => onChange(withDiscount(form, crypto.randomUUID()))}
          >
            Add discount
          </Button>
        </div>
        <div className="flex flex-col border-t">
          <MoneyOptionRow label={rates} value={reading.ok ? exact(reading.extraCents) : ''}>
            <div className="flex gap-3">
              <MoneyField label="Service %">
                <Input
                  value={form.service}
                  inputMode="decimal"
                  onChange={({ target }) => onChange({ ...form, service: target.value })}
                />
              </MoneyField>
              <MoneyField label="GST %">
                <Input
                  value={form.gst}
                  inputMode="decimal"
                  onChange={({ target }) => onChange({ ...form, gst: target.value })}
                />
              </MoneyField>
            </div>
          </MoneyOptionRow>
          <MoneyOptionRow label="Date" value={dayOrToday(form.spentOn, today)}>
            <Input
              aria-label="Date"
              type="date"
              value={form.spentOn}
              onChange={({ target }) => onChange({ ...form, spentOn: target.value })}
            />
          </MoneyOptionRow>
          <p className="flex min-h-12 items-center justify-between gap-3 font-semibold">
            Total <span>{reading.ok ? exact(reading.totalCents) : '…'}</span>
          </p>
        </div>
      </Card>
    </div>
  )
}
