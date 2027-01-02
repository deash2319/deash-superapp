'use client'

import { ChevronDownIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import {
  inCurrency,
  isSgdTyped,
  readAmount,
  withRate,
  type AmountDraft,
} from '../../domain/money-amount-draft.entity'
import { centsToInput, formatMoney } from '../../domain/money-amount.entity'
import { CURRENCY_CODES, type CurrencyCode } from '../../domain/money-currency.entity'
import { dayLabel } from '../../domain/money-month.entity'
import { CURRENCIES, CURRENCY } from '../../domain/money.constants'
import { useMoneyRates } from '../hooks/use-money-rates.hook'
import { MoneyField } from './money-form.component'

/** Rates of a long weekend are still the newest there are; older ones say which day they are of. */
const FRESH_DAYS = 4
const DAY_MS = 24 * 60 * 60 * 1000

type MoneyAmountFieldProps = {
  /** As typed: the newest rate is left out of it, so that it stays the newest until Save. */
  value: AmountDraft
  onChange: (draft: AmountDraft) => void
  /** The amount of the bill being edited, to go back to. */
  saved?: AmountDraft | null
  /** Today, `YYYY-MM-DD`. */
  today: string
}

const isCode = (code: string): code is CurrencyCode => code in CURRENCIES

/**
 * What a bill came to, in the currency it was paid in. An overseas one shows about how much that
 * is in SGD, until someone types what the card charged.
 */
export const MoneyAmountField = ({
  value,
  onChange,
  saved = null,
  today,
}: MoneyAmountFieldProps) => {
  const { rates, lastUsed } = useMoneyRates()
  const id = useId()
  /** Typing goes straight into the card amount once someone asked for it. */
  const [isCardAsked, setIsCardAsked] = useState(false)
  const shown = withRate(value, rates)
  const { currency, typed, card, rate } = shown
  const { amountCents } = readAmount(shown)
  const estimate = readAmount(withRate({ ...value, card: null }, rates)).amountCents
  const codes = [lastUsed, ...CURRENCY_CODES.filter((code) => code !== lastUsed)]
  const newest = rates?.perSgd[currency] ?? null
  const isOld =
    rates !== null &&
    value.rate === null &&
    newest !== null &&
    Date.parse(today) - Date.parse(rates.date) > FRESH_DAYS * DAY_MS

  const link = (label: string, next: AmountDraft, onPress?: () => void) => (
    <Button
      type="button"
      variant="ghost"
      className="shrink-0 px-0 text-sm text-(--app-link) hover:bg-transparent"
      onClick={() => {
        onPress?.()
        onChange(next)
      }}
    >
      {label}
    </Button>
  )

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="type-caption">
        Amount
      </label>
      <div className="relative">
        <Input
          id={id}
          aria-label={`Amount (${currency})`}
          autoComplete="off"
          inputMode="decimal"
          placeholder={CURRENCIES[currency].decimals === 0 ? '0' : '0.00'}
          className="pr-28"
          value={typed}
          onChange={({ target }) => onChange({ ...value, typed: target.value })}
        />
        <Select
          aria-label="Currency"
          className="absolute inset-y-0 right-0 w-28 appearance-none border-transparent bg-transparent pr-8 pl-2 text-muted-foreground"
          value={currency}
          onChange={({ target }) =>
            isCode(target.value) && onChange(inCurrency(value, target.value, saved))
          }
        >
          {codes.map((code) => (
            <option key={code} value={code}>
              {code} {CURRENCIES[code].symbol}
            </option>
          ))}
        </Select>
        <ChevronDownIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
      </div>
      {currency !== CURRENCY && !isSgdTyped(shown) && (
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="type-caption">
            {amountCents !== null &&
              `About S${formatMoney(amountCents, { exact: true })} (estimate${
                isOld ? `, rate of ${dayLabel(rates.date)}` : ''
              })`}
          </p>
          {/* Empty, so that an estimate is never saved as what the card charged. */}
          {link('Use card amount', { ...shown, card: '' }, () => setIsCardAsked(true))}
        </div>
      )}
      {isSgdTyped(shown) && (
        <>
          {rate === null && newest === null && (
            <p className="type-caption">There is no rate for {currency} on this phone yet.</p>
          )}
          <MoneyField
            label={rate === null ? 'What it came to (SGD)' : 'What the card charged (SGD)'}
          >
            <Input
              autoComplete="off"
              inputMode="decimal"
              autoFocus={isCardAsked}
              placeholder={estimate === null ? '0.00' : centsToInput(estimate)}
              value={card ?? ''}
              onChange={({ target }) => onChange({ ...value, card: target.value })}
            />
          </MoneyField>
          {(rate ?? newest) !== null && (
            <div className="flex">{link('Use the estimate', { ...value, card: null })}</div>
          )}
        </>
      )}
    </div>
  )
}
