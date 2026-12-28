import { describe, expect, it } from 'vitest'
import {
  cardLabel,
  isCardYear,
  isDayOfMonth,
  isLastFour,
  isMonth,
  isTermsUrl,
  looksLikeCardNumber,
  sortCards,
  type MoneyCard,
} from './money-card.entity'

const card = (id: string, ownerId: string, name: string): MoneyCard => ({
  id,
  ownerId,
  name,
  issuer: null,
  lastFour: null,
  rewardType: 'cashback',
  expiry: null,
  feeCheck: null,
  billCheckDay: null,
  terms: { url: null, notes: null, checkedOn: null },
  notes: null,
  createdAt: new Date(2026, 0, 1),
})

describe('cards', () => {
  it('takes only four digits as the last four', () => {
    expect(isLastFour('4242')).toBe(true)
    expect(isLastFour('0001')).toBe(true)
    expect(isLastFour('424')).toBe(false)
    expect(isLastFour('42424')).toBe(false)
    expect(isLastFour('42a2')).toBe(false)
  })

  it('checks months, days of a month and years', () => {
    expect(isMonth(1) && isMonth(12)).toBe(true)
    expect(isMonth(0) || isMonth(13) || isMonth(1.5)).toBe(false)
    expect(isDayOfMonth(2, 29)).toBe(true)
    expect(isDayOfMonth(2, 30)).toBe(false)
    expect(isDayOfMonth(4, 31)).toBe(false)
    expect(isDayOfMonth(12, 31)).toBe(true)
    expect(isDayOfMonth(1, 0)).toBe(false)
    expect(isCardYear(2028) && isCardYear(2000) && isCardYear(2100)).toBe(true)
    expect(isCardYear(1999) || isCardYear(2101) || isCardYear(28)).toBe(false)
  })

  it('takes only https links to the terms', () => {
    expect(isTermsUrl('https://bank.example/terms')).toBe(true)
    expect(isTermsUrl('http://bank.example/terms')).toBe(false)
    expect(isTermsUrl('javascript:alert(1)')).toBe(false)
    expect(isTermsUrl('https://user:pass@bank.example')).toBe(false)
    expect(isTermsUrl('not a link')).toBe(false)
    expect(isTermsUrl(`https://bank.example/${'a'.repeat(500)}`)).toBe(false)
  })

  it('spots a whole card number however it is written', () => {
    expect(looksLikeCardNumber('4242424242424242')).toBe(true)
    expect(looksLikeCardNumber('my card 4242 4242 4242 4242 thanks')).toBe(true)
    expect(looksLikeCardNumber('4242-4242-4242-4242')).toBe(true)
    // An Amex number, 4-6-5.
    expect(looksLikeCardNumber('3782 822463 10005')).toBe(true)
  })

  it('leaves dates, phone numbers and amounts alone', () => {
    expect(looksLikeCardNumber('Checked 2026-12-27, renews 2027-01-01')).toBe(false)
    expect(looksLikeCardNumber('Call 1800 222 2222 to waive')).toBe(false)
    expect(looksLikeCardNumber('Cap $1,000 a month, 4242')).toBe(false)
    // Sixteen digits that fail the card check are not a card number.
    expect(looksLikeCardNumber('4242424242424241')).toBe(false)
  })

  it('lists your cards first, then by name', () => {
    const sorted = sortCards(
      [card('3', 'partner', 'Alpha'), card('2', 'me', 'beta'), card('1', 'me', 'Alpha')],
      'me',
    )
    expect(sorted.map(({ id }) => id)).toEqual(['1', '2', '3'])
  })

  it('names a card with its last four digits when there are some', () => {
    expect(cardLabel({ name: 'Everyday', lastFour: '4242' })).toBe('Everyday ·· 4242')
    expect(cardLabel({ name: 'Everyday', lastFour: null })).toBe('Everyday')
  })
})
