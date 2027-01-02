import { centsToInput, toCents } from './money-amount.entity'
import {
  sgdCentsAt,
  toSmallestUnits,
  unitsToInput,
  type CurrencyCode,
  type DailyRates,
  type OverseasAmount,
} from './money-currency.entity'
import type { SharedExpense } from './money-shared-expense.entity'
import { CURRENCY } from './money.constants'

/** The amount field of a bill, as typed. */
export type AmountDraft = {
  currency: CurrencyCode
  /** In `currency`. */
  typed: string
  /** What the card charged in SGD, as typed; null while the rate says what it comes to. */
  card: string | null
  /** How much of the currency one SGD is. Null for SGD, and when there is no rate. */
  rate: number | null
}

/** What the amount field holds. Both are null until it can be read. */
export type AmountReading = {
  /** What the bill comes to in SGD, whichever currency it was paid in. */
  amountCents: number | null
  overseas: OverseasAmount | null
}

/** The field for a new bill, or as a saved one was typed. */
export const amountDraftOf = (
  saved: Pick<SharedExpense, 'amountCents' | 'overseas'> | null,
): AmountDraft => {
  if (!saved) return { currency: CURRENCY, typed: '', card: null, rate: null }
  const { amountCents, overseas } = saved
  const sgd = centsToInput(amountCents)
  if (!overseas) return { currency: CURRENCY, typed: sgd, card: null, rate: null }
  const { currency, amount, isEstimate } = overseas
  return {
    currency,
    typed: unitsToInput(amount, currency),
    card: isEstimate ? null : sgd,
    // The rate of the day it was paid, not of today.
    rate: overseas.rate,
  }
}

/**
 * The same amount in another currency; its rate comes with `withRate`. Back in the currency that
 * the bill was `saved` in, it has the rate and the card amount it had.
 */
export const inCurrency = (
  draft: AmountDraft,
  currency: CurrencyCode,
  saved: AmountDraft | null = null,
): AmountDraft => {
  const before = saved?.currency === currency ? saved : { card: null, rate: null }
  return { currency, typed: draft.typed, card: before.card, rate: before.rate }
}

/**
 * The field with the newest rate, when it goes by one and has none yet. The rates can arrive
 * while the form is open.
 */
export const withRate = (draft: AmountDraft, rates: DailyRates | null): AmountDraft => {
  const { currency, card, rate } = draft
  if (currency === CURRENCY || card !== null || rate !== null) return draft
  return { ...draft, rate: rates?.perSgd[currency] ?? null }
}

/** Whether the SGD amount is typed: someone knows what the card charged, or there is no rate. */
export const isSgdTyped = ({ currency, card, rate }: AmountDraft) =>
  currency !== CURRENCY && (card !== null || rate === null)

/** Reads the field. An overseas amount without an SGD one is not finished yet. */
export const readAmount = (draft: AmountDraft): AmountReading => {
  const { currency, typed, card, rate } = draft
  if (currency === CURRENCY) return { amountCents: toCents(typed), overseas: null }
  const amount = toSmallestUnits(typed, currency)
  if (amount === null || amount <= 0) return { amountCents: null, overseas: null }
  if (isSgdTyped(draft)) {
    const overseas = { currency, amount, rate, isEstimate: false }
    return { amountCents: toCents(card ?? ''), overseas }
  }
  const amountCents = rate === null ? null : sgdCentsAt({ currency, amount }, rate)
  return { amountCents, overseas: { currency, amount, rate, isEstimate: true } }
}
