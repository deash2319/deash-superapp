import { describe, expect, it } from 'vitest'
import {
  amountDraftOf,
  inCurrency,
  isSgdTyped,
  readAmount,
  withRate,
  type AmountDraft,
} from './money-amount-draft.entity'
import type { DailyRates } from './money-currency.entity'

const rates: DailyRates = { date: '2027-01-02', perSgd: { JPY: 128, MYR: 3.2 } }
const yen: AmountDraft = { currency: 'JPY', typed: '3,200', card: null, rate: 128 }

describe('amountDraftOf', () => {
  it('starts in SGD, and shows a saved bill as it was typed', () => {
    expect(amountDraftOf(null)).toEqual({
      currency: 'SGD',
      typed: '',
      card: null,
      rate: null,
    })
    expect(amountDraftOf({ amountCents: 4200, overseas: null }).typed).toBe('42.00')
  })

  it('keeps the rate of the day an overseas bill was paid', () => {
    const overseas = { currency: 'JPY', amount: 3200, rate: 120, isEstimate: true } as const
    expect(amountDraftOf({ amountCents: 2667, overseas })).toEqual({
      currency: 'JPY',
      typed: '3200',
      card: null,
      rate: 120,
    })
  })

  it('shows what the card charged', () => {
    const overseas = { currency: 'MYR', amount: 1250, rate: null, isEstimate: false } as const
    expect(amountDraftOf({ amountCents: 391, overseas })).toEqual({
      currency: 'MYR',
      typed: '12.50',
      card: '3.91',
      rate: null,
    })
  })
})

describe('inCurrency and withRate', () => {
  it('keep what was typed, at the other currency’s rate', () => {
    const ringgit = inCurrency({ ...yen, card: '27' }, 'MYR')
    expect(ringgit).toEqual({ currency: 'MYR', typed: '3,200', card: null, rate: null })
    expect(withRate(ringgit, rates).rate).toBe(3.2)
    expect(withRate(inCurrency(yen, 'SGD'), rates).rate).toBeNull()
    expect(withRate(inCurrency(yen, 'VND'), rates).rate).toBeNull()
    expect(withRate(ringgit, null).rate).toBeNull()
  })

  it('have the card amount and rate of a saved bill again, back in its currency', () => {
    const saved = { ...yen, card: '26.12', rate: 120 }
    const mistake = inCurrency(saved, 'MYR', saved)
    expect(mistake).toMatchObject({ card: null, rate: null })
    expect(inCurrency(mistake, 'JPY', saved)).toEqual(saved)
  })

  it('never change the rate a bill has, or give one to a typed SGD amount', () => {
    expect(withRate({ ...yen, rate: 120 }, rates).rate).toBe(120)
    expect(withRate({ ...yen, rate: null, card: '25' }, rates).rate).toBeNull()
  })
})

describe('readAmount', () => {
  it('reads SGD as before', () => {
    const sgd: AmountDraft = { currency: 'SGD', typed: '12.5', card: null, rate: null }
    expect(readAmount(sgd)).toEqual({ amountCents: 1250, overseas: null })
    expect(readAmount({ ...sgd, typed: 'lots' }).amountCents).toBeNull()
  })

  it('works out the SGD amount from the rate, as an estimate', () => {
    expect(readAmount(yen)).toEqual({
      amountCents: 2500,
      overseas: { currency: 'JPY', amount: 3200, rate: 128, isEstimate: true },
    })
  })

  it('takes what the card charged, which is no estimate', () => {
    expect(readAmount({ ...yen, card: '25.63' })).toEqual({
      amountCents: 2563,
      overseas: { currency: 'JPY', amount: 3200, rate: 128, isEstimate: false },
    })
    expect(readAmount({ ...yen, card: '' }).amountCents).toBeNull()
  })

  it('asks for the SGD amount when there is no rate', () => {
    const dong: AmountDraft = { currency: 'VND', typed: '90000', card: null, rate: null }
    expect(isSgdTyped(dong)).toBe(true)
    expect(isSgdTyped(yen)).toBe(false)
    expect(readAmount(dong).amountCents).toBeNull()
    expect(readAmount({ ...dong, card: '4.80' })).toEqual({
      amountCents: 480,
      overseas: { currency: 'VND', amount: 90_000, rate: null, isEstimate: false },
    })
  })

  it.each(['', '0', '12.5', '-3', 'x'])('reads no amount of yen from "%s"', (typed) => {
    expect(readAmount({ ...yen, typed })).toEqual({ amountCents: null, overseas: null })
  })
})
