'use client'

import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { formatMoney, toCents } from '../../domain/money-amount.entity'
import type { MoneyCategory } from '../../domain/money-category.entity'
import { otherOwesFor } from '../../domain/money-shared-expense.entity'
import {
  EVEN_PERCENT,
  formatPercent,
  otherPercentOf,
  percentFor,
  restOf,
  splitModeFor,
  toPercent,
  type PersonSplit,
} from '../../domain/money-split.entity'
import { SPLIT_CHOICES, type SplitChoice, type SplitMode } from '../../domain/money.constants'
import { useMoneyNames } from '../hooks/use-money-store.hook'
import { MoneyField } from './money-form.component'
import { MoneyPercentFields, pairFrom, type PercentPair } from './money-percent-fields.component'

/** How the bill in the form is split, as chosen and typed. */
export type SplitDraft = { choice: SplitChoice; percents: PercentPair; custom: string }

/** What the form saves for a split, or what is wrong with it. */
export type SplitReading =
  | {
      ok: true
      mode: SplitMode
      percentSplit: PersonSplit | null
      customCents: number
      owedCents: number
    }
  | { ok: false; message: string }

/** The split a new bill in this category starts from. */
export const startingSplit = (category: MoneyCategory | null, meId: string): SplitDraft => ({
  choice: 'percent',
  percents: pairFrom(percentFor(category?.split ?? null, meId)),
  custom: '',
})

/** Checks a typed split against the bill, and works out what the person who didn't pay owes. */
export const readSplit = (
  { choice, percents, custom }: SplitDraft,
  { amountCents, paidBy, meId }: { amountCents: number; paidBy: string; meId: string },
): SplitReading => {
  const mode = splitModeFor(choice, { paidBy, meId })
  const mine = toPercent(percents.mine)
  if (mode === 'percent' && mine === null) {
    return { ok: false, message: 'Each percentage has to be from 0 to 100.' }
  }
  const customCents = mode === 'custom' ? toCents(custom) : 0
  if (customCents === null || customCents < 0 || customCents > amountCents) {
    return { ok: false, message: 'The set amount has to be between $0 and the total.' }
  }
  const percentSplit =
    mode === 'percent' && mine !== null ? { personId: meId, percent: mine } : null
  const otherPercent = percentSplit ? otherPercentOf(percentSplit, paidBy) : undefined
  const owedCents = otherOwesFor(amountCents, mode, { customCents, otherPercent })
  return { ok: true, mode, percentSplit, customCents, owedCents }
}

type MoneySplitFieldsProps = {
  value: SplitDraft
  onChange: (split: SplitDraft) => void
  /** Null until a proper amount is typed. */
  amountCents: number | null
  paidBy: string
  /** The bill's category, to offer its usual split when this one differs. */
  category: MoneyCategory | null
}

/** How a bill is split, and in plain words who then owes whom, before it is saved. */
export const MoneySplitFields = ({
  value,
  onChange,
  amountCents,
  paidBy,
  category,
}: MoneySplitFieldsProps) => {
  const { me, partner } = useMoneyNames()
  const other = partner?.name ?? 'the other person'
  const isMePaying = paidBy === me.id
  const labels: Record<SplitChoice, string> = {
    percent: 'By percentage',
    half: 'Split in half',
    'all-me': 'All for you',
    'all-partner': `All for ${other}`,
    custom: isMePaying ? `${other} owes a set amount` : 'You owe a set amount',
  }

  const usualPercent = percentFor(category?.split ?? null, me.id)
  const chosenPercent = value.choice === 'half' ? EVEN_PERCENT : toPercent(value.percents.mine)
  const isUsual =
    (value.choice === 'percent' || value.choice === 'half') && chosenPercent === usualPercent

  const outcome = () => {
    if (amountCents === null || amountCents <= 0) return 'Enter the amount to see who owes what.'
    const reading = readSplit(value, { amountCents, paidBy, meId: me.id })
    if (!reading.ok) return reading.message
    if (reading.owedCents === 0) return 'Nobody owes anything for this.'
    const owed = formatMoney(reading.owedCents, { exact: true })
    const total = formatMoney(amountCents, { exact: true })
    return isMePaying
      ? `${other} owes you ${owed} of ${total}.`
      : `You owe ${other} ${owed} of ${total}.`
  }

  return (
    <div className="flex flex-col gap-3">
      <MoneyField label="Split">
        <Select
          value={value.choice}
          onChange={({ target }) => onChange({ ...value, choice: target.value as SplitChoice })}
          className="h-11"
        >
          {SPLIT_CHOICES.map((choice) => (
            <option key={choice} value={choice}>
              {labels[choice]}
            </option>
          ))}
        </Select>
      </MoneyField>
      {value.choice === 'percent' && (
        <MoneyPercentFields
          partnerName={other}
          value={value.percents}
          onChange={(percents) => onChange({ ...value, percents })}
        />
      )}
      {value.choice === 'custom' && (
        <MoneyField label={isMePaying ? `What ${other} owes` : 'What you owe'}>
          <Input
            inputMode="decimal"
            placeholder="0.00"
            autoComplete="off"
            value={value.custom}
            onChange={({ target }) => onChange({ ...value, custom: target.value })}
          />
        </MoneyField>
      )}
      <p role="status" className="rounded-lg bg-secondary p-3 text-sm font-medium">
        {outcome()}
      </p>
      {category && !isUsual && (
        <Button
          type="button"
          variant="ghost"
          className="self-start"
          onClick={() =>
            onChange({ ...value, choice: 'percent', percents: pairFrom(usualPercent) })
          }
        >
          Use {category.name}&apos;s usual split: you {formatPercent(usualPercent)}, {other}{' '}
          {formatPercent(restOf(usualPercent))}
        </Button>
      )}
    </div>
  )
}
