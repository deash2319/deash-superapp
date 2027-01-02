import { z } from 'zod'
import { CURRENCIES, CURRENCY } from './money.constants'

export type CurrencyCode = keyof typeof CURRENCIES
export type OverseasCode = Exclude<CurrencyCode, typeof CURRENCY>

export const CURRENCY_CODES = Object.keys(CURRENCIES) as [CurrencyCode, ...CurrencyCode[]]

/** Every currency but ours, which needs no rate. */
export const OVERSEAS_CODES = CURRENCY_CODES.filter(
  (code): code is OverseasCode => code !== CURRENCY,
)

/** The day's rates: how much of each currency one Singapore dollar is. */
export const dailyRatesSchema = z.object({
  /** The day they are of, `YYYY-MM-DD`. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  perSgd: z.partialRecord(z.enum(CURRENCY_CODES), z.number().positive()),
})
export type DailyRates = z.output<typeof dailyRatesSchema>

/** What was paid overseas, next to what it comes to in SGD. */
export const overseasAmountSchema = z.object({
  currency: z.enum(OVERSEAS_CODES),
  /** In its smallest unit: whole yen, cents of a dollar. */
  amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  /** How much of it one SGD was that day; null when there was no rate to go by. */
  rate: z.number().positive().nullable(),
  /** The SGD amount comes from the rate; false once someone typed what the card charged. */
  isEstimate: z.boolean(),
})
export type OverseasAmount = z.output<typeof overseasAmountSchema>

/** Reads a typed amount in a currency, with no more decimals than it has. Null when it is not one. */
export const toSmallestUnits = (input: string, currency: CurrencyCode): number | null => {
  const { decimals } = CURRENCIES[currency]
  const match = /^(\d*)(?:\.(\d*))?$/.exec(input.replace(/[\s,]/g, ''))
  if (!match) return null
  const [, whole = '', typedFraction = ''] = match
  // `3200.00` is a whole amount of yen too, as it was typed in dollars first.
  const fraction = typedFraction.replace(/0+$/, '')
  if (whole + typedFraction === '' || fraction.length > decimals) return null
  const units = Number(whole || '0') * 10 ** decimals + Number(fraction.padEnd(decimals, '0'))
  return Number.isSafeInteger(units) ? units : null
}

/** `3200` yen → `3200`, `1250` ringgit cents → `12.50`, for an input's starting value. */
export const unitsToInput = (amount: number, currency: CurrencyCode) => {
  const { decimals } = CURRENCIES[currency]
  return (amount / 10 ** decimals).toFixed(decimals)
}

/** `JPY 3,200`, `MYR 12.50`. */
export const formatOverseas = ({
  currency,
  amount,
}: Pick<OverseasAmount, 'currency' | 'amount'>) => {
  const { decimals } = CURRENCIES[currency]
  const number = new Intl.NumberFormat('en-SG', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount / 10 ** decimals)
  return `${currency} ${number}`
}

/** What an overseas amount is in whole Singapore cents, at a rate. */
export const sgdCentsAt = (
  { currency, amount }: Pick<OverseasAmount, 'currency' | 'amount'>,
  rate: number,
) => Math.round((amount / 10 ** CURRENCIES[currency].decimals / rate) * 100)
