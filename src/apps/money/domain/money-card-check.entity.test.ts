import { describe, expect, it } from 'vitest'
import {
  cardCheckStatus,
  cardExpiryState,
  checksDueOn,
  checkWords,
  isCheckPeriod,
  occurrencesNear,
  openChecks,
  upcomingChecks,
  type CardCheck,
} from './money-card-check.entity'
import type { MoneyCard } from './money-card.entity'

const card = (changes: Partial<MoneyCard> = {}): MoneyCard => ({
  id: 'card-1',
  ownerId: 'me',
  name: 'Everyday',
  issuer: null,
  lastFour: null,
  rewardType: 'cashback',
  expiry: null,
  feeCheck: null,
  billCheckDay: null,
  terms: { url: null, notes: null, checkedOn: null },
  notes: null,
  createdAt: new Date(2026, 0, 1),
  ...changes,
})

const tick = (kind: CardCheck['kind'], period: string, cardId = 'card-1'): CardCheck => ({
  id: `tick-${kind}-${period}`,
  cardId,
  kind,
  period,
  doneBy: 'partner',
  doneAt: new Date(2027, 2, 1),
})

const open = (cards: MoneyCard[], today: string, checks: CardCheck[] = []) =>
  openChecks(cards, checks, today).map(({ kind, period, dueOn }) => ({ kind, period, dueOn }))

describe('bill checks', () => {
  it('asks about last month until this month’s day comes', () => {
    const bill = card({ billCheckDay: 15 })
    expect(open([bill], '2027-03-10')).toEqual([
      { kind: 'bill', period: '2027-02', dueOn: '2027-02-15' },
    ])
    expect(open([bill], '2027-03-14')).toEqual([
      { kind: 'bill', period: '2027-02', dueOn: '2027-02-15' },
    ])
    expect(open([bill], '2027-03-15')).toEqual([
      { kind: 'bill', period: '2027-03', dueOn: '2027-03-15' },
    ])
  })

  it('uses the last day of a short month, in leap years too', () => {
    const bill = card({ billCheckDay: 31 })
    expect(open([bill], '2027-02-27')).toEqual([
      { kind: 'bill', period: '2027-01', dueOn: '2027-01-31' },
    ])
    expect(open([bill], '2027-02-28')).toEqual([
      { kind: 'bill', period: '2027-02', dueOn: '2027-02-28' },
    ])
    expect(open([bill], '2028-02-29')).toEqual([
      { kind: 'bill', period: '2028-02', dueOn: '2028-02-29' },
    ])
    expect(open([bill], '2027-04-30')).toEqual([
      { kind: 'bill', period: '2027-04', dueOn: '2027-04-30' },
    ])
  })

  it('crosses the new year', () => {
    const bill = card({ billCheckDay: 5 })
    expect(open([bill], '2027-01-03')).toEqual([
      { kind: 'bill', period: '2026-12', dueOn: '2026-12-05' },
    ])
  })

  it('goes away once either of you ticks it off, and only for that month', () => {
    const bill = card({ billCheckDay: 15 })
    expect(open([bill], '2027-03-20', [tick('bill', '2027-03')])).toEqual([])
    expect(open([bill], '2027-03-20', [tick('bill', '2027-02')])).toEqual([
      { kind: 'bill', period: '2027-03', dueOn: '2027-03-15' },
    ])
    // A tick on another card does not count.
    expect(open([bill], '2027-03-20', [tick('bill', '2027-03', 'card-2')])).toHaveLength(1)
  })
})

describe('annual fee checks', () => {
  it('falls on 28 February in a year with no 29th', () => {
    const fee = card({ feeCheck: { month: 2, day: 29 } })
    const near = occurrencesNear(fee, '2027-06-01').filter(({ kind }) => kind === 'fee')
    expect(near.map(({ period, dueOn }) => [period, dueOn])).toEqual([
      ['2026', '2026-02-28'],
      ['2027', '2027-02-28'],
      ['2028', '2028-02-29'],
    ])
  })

  it('stays on the list for 60 days, then lets it go', () => {
    const fee = card({ feeCheck: { month: 3, day: 1 } })
    expect(open([fee], '2027-02-28')).toEqual([])
    expect(open([fee], '2027-03-01')).toEqual([
      { kind: 'fee', period: '2027', dueOn: '2027-03-01' },
    ])
    expect(open([fee], '2027-04-29')).toHaveLength(1)
    expect(open([fee], '2027-04-30')).toEqual([])
  })

  it('carries a December check into January', () => {
    const fee = card({ feeCheck: { month: 12, day: 20 } })
    expect(open([fee], '2027-01-10')).toEqual([
      { kind: 'fee', period: '2026', dueOn: '2026-12-20' },
    ])
  })
})

describe('expiry checks', () => {
  it('opens on the first of the month before, and closes when the card runs out', () => {
    const expiring = card({ expiry: { month: 3, year: 2028 } })
    expect(open([expiring], '2028-01-31')).toEqual([])
    expect(open([expiring], '2028-02-01')).toEqual([
      { kind: 'expiry', period: '2028-03', dueOn: '2028-02-01' },
    ])
    expect(open([expiring], '2028-03-31')).toHaveLength(1)
    expect(open([expiring], '2028-04-01')).toEqual([])
  })

  it('opens in December for a card that runs out in January', () => {
    const january = card({ expiry: { month: 1, year: 2028 } })
    expect(open([january], '2027-12-01')).toEqual([
      { kind: 'expiry', period: '2028-01', dueOn: '2027-12-01' },
    ])
  })

  it('reads as valid, expiring or expired', () => {
    const expiring = card({ expiry: { month: 3, year: 2028 } })
    expect(cardExpiryState(expiring, '2028-01-31')).toBe('valid')
    expect(cardExpiryState(expiring, '2028-02-01')).toBe('expiring')
    expect(cardExpiryState(expiring, '2028-03-31')).toBe('expiring')
    expect(cardExpiryState(expiring, '2028-04-01')).toBe('expired')
    expect(cardExpiryState(card(), '2028-04-01')).toBe('unknown')
  })
})

describe('lists of checks', () => {
  const both = [
    card({ billCheckDay: 15, feeCheck: { month: 3, day: 1 } }),
    card({ id: 'card-2', billCheckDay: 1, expiry: { month: 4, year: 2027 } }),
  ]

  it('puts the oldest open check first, then bills, fees and expiries', () => {
    expect(open(both, '2027-03-10')).toEqual([
      { kind: 'bill', period: '2027-02', dueOn: '2027-02-15' },
      { kind: 'bill', period: '2027-03', dueOn: '2027-03-01' },
      { kind: 'fee', period: '2027', dueOn: '2027-03-01' },
      { kind: 'expiry', period: '2027-04', dueOn: '2027-03-01' },
    ])
  })

  it('lists the next 30 days after today, ticked early or not', () => {
    const upcoming = upcomingChecks(both, [tick('bill', '2027-03')], '2027-03-10')
    expect(
      upcoming.map(({ kind, period, dueOn, done }) => [kind, period, dueOn, done?.id ?? null]),
    ).toEqual([
      ['bill', '2027-03', '2027-03-15', 'tick-bill-2027-03'],
      ['bill', '2027-04', '2027-04-01', null],
    ])
    expect(upcomingChecks(both, [], '2027-03-10').every(({ dueOn }) => dueOn > '2027-03-10')).toBe(
      true,
    )
  })

  it('finds what is due on one day for the morning reminder, ticked ones left out', () => {
    expect(checksDueOn(both, [], '2027-03-01').map(({ kind, cardId }) => [kind, cardId])).toEqual([
      ['bill', 'card-2'],
      ['fee', 'card-1'],
      ['expiry', 'card-2'],
    ])
    expect(checksDueOn(both, [tick('fee', '2027')], '2027-03-01')).toHaveLength(2)
    expect(checksDueOn(both, [], '2027-03-02')).toEqual([])
  })

  it('shows one line per kind on the card: the open one, or else the next', () => {
    const status = cardCheckStatus(both[0] as MoneyCard, [tick('fee', '2027')], '2027-03-10')
    expect(status.map(({ kind, period, done }) => [kind, period, Boolean(done)])).toEqual([
      ['bill', '2027-02', false],
      ['fee', '2027', true],
    ])
    const later = cardCheckStatus(both[0] as MoneyCard, [], '2027-06-01')
    expect(later.map(({ kind, period }) => [kind, period])).toEqual([
      ['bill', '2027-05'],
      ['fee', '2028'],
    ])
  })

  it('shows an expired card’s last expiry check', () => {
    const status = cardCheckStatus(card({ expiry: { month: 1, year: 2027 } }), [], '2027-06-01')
    expect(status.map(({ kind, period }) => [kind, period])).toEqual([['expiry', '2027-01']])
  })
})

describe('check words and periods', () => {
  it('checks that a period fits its kind', () => {
    expect(isCheckPeriod('bill', '2027-03')).toBe(true)
    expect(isCheckPeriod('bill', '2027-13')).toBe(false)
    expect(isCheckPeriod('bill', '2027')).toBe(false)
    expect(isCheckPeriod('expiry', '2028-00')).toBe(false)
    expect(isCheckPeriod('fee', '2027')).toBe(true)
    expect(isCheckPeriod('fee', '2027-03')).toBe(false)
  })

  it('says what each check asks', () => {
    expect(checkWords({ kind: 'bill', period: '2027-03' })).toBe('Check the March bill is paid')
    expect(checkWords({ kind: 'fee', period: '2027' })).toBe(
      'Ask the bank to waive the 2027 annual fee',
    )
    expect(checkWords({ kind: 'expiry', period: '2028-03' })).toBe(
      'Check the new card came: this one expires at the end of March 2028',
    )
  })
})
