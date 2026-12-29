'use client'

import { CameraIcon, PlusIcon, ReceiptIcon, Trash2Icon } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { EmptyState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { centsToInput, formatMoney, toCents } from '../../domain/money-amount.entity'
import { toDayKey } from '../../domain/money-month.entity'
import {
  splitReceipt,
  type ReceiptLine,
  type ReceiptSplit,
} from '../../domain/money-receipt.entity'
import { RECEIPT_DEFAULTS, type SplitFor } from '../../domain/money.constants'
import type { ReceiptDraft } from '../../server/money.container'
import { MoneyField } from '../components/money-form.component'
import { MoneySplitTag } from '../components/money-split-tag.component'
import { useMoneyReceiptPhoto } from '../hooks/use-money-receipt-photo.hook'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'

type DraftLine = { key: number; name: string; amount: string; forWhom: SplitFor }

let nextKey = 0
const newLine = (name = '', amount = '', forWhom: SplitFor = 'both'): DraftLine => {
  nextKey += 1
  return { key: nextKey, name, amount, forWhom }
}

/** Typed lines as the maths needs them; null while any line is half filled in. */
export const readLines = (lines: readonly DraftLine[]): ReceiptLine[] | null => {
  const filled = lines.filter(({ name, amount }) => name.trim() !== '' || amount.trim() !== '')
  const read = filled.map(({ name, amount, forWhom }) => ({
    name: name.trim(),
    amountCents: toCents(amount),
    forWhom,
  }))
  if (read.some(({ name, amountCents }) => name === '' || amountCents === null)) return null
  return read.map(({ name, amountCents, forWhom }) => ({
    name,
    amountCents: amountCents ?? 0,
    forWhom,
  }))
}

const readPercent = (text: string) => {
  const value = Number(text)
  return text.trim() !== '' && Number.isFinite(value) ? value : null
}

/**
 * Split: share one restaurant bill item by item. Tag each item Both, or for one of you;
 * service charge and GST are shared in proportion. The result goes into Us.
 */
export const MoneySplitScreen = () => {
  const { data, today, run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const shrinkPhoto = useMoneyReceiptPhoto()
  const { me, partner } = useMoneyNames()
  const dining = data.usCategories.find(({ name }) => name === 'Dining')
  const [paidBy, setPaidBy] = useState(me.id)
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState(dining?.id ?? '')
  const [lines, setLines] = useState<DraftLine[]>(() => [newLine()])
  const [service, setService] = useState(String(RECEIPT_DEFAULTS.servicePercent))
  const [gst, setGst] = useState(String(RECEIPT_DEFAULTS.gstPercent))
  const [isReading, setIsReading] = useState(false)
  const photo = useRef<HTMLInputElement>(null)

  if (!partner) {
    return (
      <EmptyState
        icon={<ReceiptIcon aria-hidden />}
        title="Split needs two of you"
        message="Once your partner joins the household, you can split bills here."
      />
    )
  }

  const isMePaying = paidBy === me.id
  const payerName = isMePaying ? 'Me' : partner.name
  const otherName = isMePaying ? partner.name : 'Me'
  const read = readLines(lines)
  const servicePercent = readPercent(service)
  const gstPercent = readPercent(gst)
  let split: ReceiptSplit | null = null
  if (read && servicePercent !== null && gstPercent !== null) {
    split = splitReceipt(read, { servicePercent, gstPercent })
  }
  const canSave = split !== null && read !== null && read.length > 0 && description.trim() !== ''

  const change = (key: number, patch: Partial<DraftLine>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))

  const fill = (receipt: ReceiptDraft) => {
    if (receipt.description) setDescription(receipt.description)
    if (receipt.servicePercent !== null) setService(String(receipt.servicePercent))
    if (receipt.gstPercent !== null) setGst(String(receipt.gstPercent))
    setLines(receipt.lines.map(({ name, amountCents }) => newLine(name, centsToInput(amountCents))))
  }

  const scan = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setIsReading(true)
    const photo = await shrinkPhoto(file)
    if (!photo) {
      setIsReading(false)
      toast.error('Could not open that photo. Try another one, or type the items in.')
      return
    }
    const result = await run(
      (app) => app.readReceipt(photo),
      'Receipt read. Check the items, then tag who had what.',
    )
    setIsReading(false)
    if (result.ok) fill(result.value)
  }

  const save = async () => {
    if (!canSave || read === null || servicePercent === null || gstPercent === null) return
    const result = await once(() =>
      run(
        (app) =>
          app.saveReceiptSplit({
            spentOn: toDayKey(today),
            description,
            categoryId: categoryId || null,
            paidBy,
            lines: read,
            servicePercent,
            gstPercent,
          }),
        'Added to Us',
      ),
    )
    if (!result?.ok) return
    setDescription('')
    setLines([newLine()])
  }

  const owes = split ? formatMoney(split.otherOwesCents, { exact: true }) : '…'

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <h1 className="type-title">Split a bill</h1>
        <div role="group" aria-label="Who paid" className="grid grid-cols-2 gap-2">
          <Button
            variant={isMePaying ? 'primary' : 'secondary'}
            aria-pressed={isMePaying}
            onClick={() => setPaidBy(me.id)}
          >
            You paid
          </Button>
          <Button
            variant={isMePaying ? 'secondary' : 'primary'}
            aria-pressed={!isMePaying}
            onClick={() => setPaidBy(partner.id)}
          >
            {partner.name} paid
          </Button>
        </div>
        <Button
          variant="secondary"
          size="block"
          disabled={isReading}
          onClick={() => photo.current?.click()}
        >
          <CameraIcon aria-hidden />
          {isReading ? 'Reading receipt…' : 'Scan receipt'}
        </Button>
        <input
          ref={photo}
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="Receipt photo"
          className="hidden"
          onChange={scan}
        />
      </header>

      <div className="flex gap-3">
        <MoneyField label="Where">
          <Input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Restaurant"
            autoComplete="off"
          />
        </MoneyField>
        <MoneyField label="Category">
          <Select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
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

      <section aria-labelledby="money-split-items" className="flex flex-col gap-2 font-mono">
        <h2 id="money-split-items" className="font-sans type-heading">
          Items
        </h2>
        <p className="font-sans type-caption">Tap the tag to say who had it.</p>
        <ul className="flex flex-col gap-2">
          {lines.map((line, index) => (
            <li key={line.key} className="flex items-center gap-2">
              <Input
                aria-label={`Item ${index + 1}`}
                value={line.name}
                onChange={(event) => change(line.key, { name: event.target.value })}
                placeholder="Item"
                className="min-w-0 flex-1"
              />
              <Input
                aria-label={`Item ${index + 1} price`}
                value={line.amount}
                inputMode="decimal"
                onChange={(event) => change(line.key, { amount: event.target.value })}
                placeholder="0.00"
                className="w-24"
              />
              <MoneySplitTag
                forWhom={line.forWhom}
                payerName={payerName}
                otherName={otherName}
                onChange={(forWhom) => change(line.key, { forWhom })}
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove item ${index + 1}`}
                onClick={() =>
                  setLines((current) =>
                    current.length === 1
                      ? [newLine()]
                      : current.filter(({ key }) => key !== line.key),
                  )
                }
              >
                <Trash2Icon aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
        <Button
          variant="ghost"
          className="self-start font-sans"
          onClick={() => setLines((current) => [...current, newLine()])}
        >
          <PlusIcon aria-hidden />
          Add item
        </Button>
      </section>

      <div className="flex gap-3">
        <MoneyField label="Service %">
          <Input
            value={service}
            inputMode="decimal"
            onChange={(event) => setService(event.target.value)}
          />
        </MoneyField>
        <MoneyField label="GST %">
          <Input value={gst} inputMode="decimal" onChange={(event) => setGst(event.target.value)} />
        </MoneyField>
      </div>

      <Card
        as="section"
        aria-label="Bill total"
        className="flex flex-col gap-1 bg-(--money-feature) p-4 text-(--money-feature-foreground)"
      >
        <p className="text-sm text-(--money-feature-muted)">
          {service || 0}% service and {gst || 0}% GST are shared in proportion.
        </p>
        <p className="text-sm">
          Bill total {split ? formatMoney(split.totalCents, { exact: true }) : '…'}
        </p>
        <p role="status" className="text-2xl font-semibold">
          {isMePaying ? `${partner.name} pays you ${owes}` : `You pay ${partner.name} ${owes}`}
        </p>
        {read === null && (
          <p className="text-sm text-(--money-feature-muted)">
            Each item needs a name and a price.
          </p>
        )}
      </Card>

      <Button size="block" disabled={!canSave || isBusy} onClick={save}>
        Add to Us
      </Button>
    </div>
  )
}
