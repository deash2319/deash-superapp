'use client'

import { useId } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import {
  inCurrency,
  isSgdTyped,
  readAmount,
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
  value: AmountDraft
  onChange: (draft: AmountDraft) => void
  /** Today, `YYYY-MM-DD`. */
  today: string
}

const isCode = (code: string): code is CurrencyCode => code in CURRENCIES

/**
 * What a bill came to, in the currency it was paid in. An overseas one shows about how much that
 * is in SGD, until someone types what the card charged.
 */
export const MoneyAmountField = ({ value, onChange, today }: MoneyAmountFieldProps) => {
  const { rates, lastUsed } = useMoneyRates()
  const id = useId()
  const { currency, typed, card, rate } = value
  const { amountCents } = readAmount(value)
  const codes = [lastUsed, ...CURRENCY_CODES.filter((code) => code !== lastUsed)]
  const newest = rates?.perSgd[currency] ?? null
  const isOld =
    rates !== null &&
    newest === rate &&
    Date.parse(today) - Date.parse(rates.date) > FRESH_DAYS * DAY_MS

  const link = (label: string, next: AmountDraft) => (
    <Button
      type="button"
      variant="ghost"
      className="shrink-0 px-0 text-sm text-(--app-link) hover:bg-transparent"
      onClick={() => onChange(next)}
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
          className="absolute inset-y-0 right-0 w-28 border-transparent bg-transparent text-right text-muted-foreground"
          value={currency}
          onChange={({ target }) =>
            isCode(target.value) && onChange(inCurrency(value, target.value))
          }
        >
          {codes.map((code) => (
            <option key={code} value={code}>
              {code} {CURRENCIES[code].symbol}
            </option>
          ))}
        </Select>
      </div>
      {currency !== CURRENCY && !isSgdTyped(value) && (
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="type-caption">
            {amountCents !== null &&
              `About S${formatMoney(amountCents, { exact: true })} (estimate${
                isOld ? `, rate of ${dayLabel(rates.date)}` : ''
              })`}
          </p>
          {link('Use card amount', {
            ...value,
            card: amountCents === null ? '' : centsToInput(amountCents),
          })}
        </div>
      )}
      {isSgdTyped(value) && (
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
              placeholder="0.00"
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
