import { describe, expect, it } from 'vitest'
import type { CardCheck } from './money-card-check.entity'
import type { MoneyCard } from './money-card.entity'
import {
  isReminderTime,
  localClock,
  reminderMessage,
  remindersDue,
  type DueReminder,
} from './money-card-reminder.entity'

const card = (changes: Partial<MoneyCard> = {}): MoneyCard => ({
  id: 'card-1',
  ownerId: 'deon',
  name: 'Everyday',
  issuer: null,
  lastFour: '4242',
  rewardType: 'cashback',
  expiry: null,
  feeCheck: null,
  billCheckDay: 15,
  terms: { url: null, notes: null, checkedOn: null },
  notes: null,
  createdAt: new Date(2026, 0, 1),
  ...changes,
})
const tick = (period: string): CardCheck => ({
  id: 't',
  cardId: 'card-1',
  kind: 'bill',
  period,
  doneBy: 'ash',
  doneAt: new Date(2027, 2, 15),
})
const names = (id: string) => ({ deon: 'Deon', ash: 'Ash' })[id] ?? 'Someone'

describe('localClock', () => {
  it('reads the day and time where each person is', () => {
    // 01:30 UTC on 1 March is 9:30 AM in Singapore and still 28 February in London.
    const now = new Date('2027-03-01T01:30:00Z')
    expect(localClock(now, 'Asia/Singapore')).toEqual({ day: '2027-03-01', minutes: 9 * 60 + 30 })
    expect(localClock(now, 'Europe/London')).toEqual({ day: '2027-03-01', minutes: 90 })
    expect(localClock(now, 'America/New_York')).toEqual({
      day: '2027-02-28',
      minutes: 20 * 60 + 30,
    })
  })

  it('follows a clock change', () => {
    // London moves to summer time at 01:00 UTC on 28 March 2027.
    expect(localClock(new Date('2027-03-28T08:00:00Z'), 'Europe/London').minutes).toBe(9 * 60)
    expect(localClock(new Date('2027-03-27T09:00:00Z'), 'Europe/London').minutes).toBe(9 * 60)
  })
})

describe('isReminderTime', () => {
  it('is from 9 AM up to 9 PM', () => {
    expect(isReminderTime(8 * 60 + 59)).toBe(false)
    expect(isReminderTime(9 * 60)).toBe(true)
    expect(isReminderTime(20 * 60 + 59)).toBe(true)
    expect(isReminderTime(21 * 60)).toBe(false)
  })
})

describe('remindersDue', () => {
  it('brings a check up on its day and 3 days later', () => {
    expect(remindersDue([card()], [], '2027-03-15')).toEqual([
      expect.objectContaining({ kind: 'bill', period: '2027-03', round: 0 }),
    ])
    expect(remindersDue([card()], [], '2027-03-18')).toEqual([
      expect.objectContaining({ kind: 'bill', period: '2027-03', round: 3 }),
    ])
    expect(remindersDue([card()], [], '2027-03-16')).toEqual([])
    expect(remindersDue([card()], [], '2027-03-19')).toEqual([])
  })

  it('stops once either of you ticks it off', () => {
    expect(remindersDue([card()], [tick('2027-03')], '2027-03-15')).toEqual([])
    expect(remindersDue([card()], [tick('2027-03')], '2027-03-18')).toEqual([])
    expect(remindersDue([card()], [tick('2027-02')], '2027-03-15')).toHaveLength(1)
  })

  it('reaches back across a month end for the follow-up', () => {
    const late = card({ billCheckDay: 30 })
    expect(remindersDue([late], [], '2027-03-03')).toEqual([
      expect.objectContaining({ period: '2027-02', dueOn: '2027-02-28', round: 3 }),
    ])
  })

  it('reaches back across a year end for the follow-up', () => {
    expect(remindersDue([card({ billCheckDay: 30 })], [], '2027-01-02')).toEqual([
      expect.objectContaining({ period: '2026-12', dueOn: '2026-12-30', round: 3 }),
    ])
  })

  it('brings up fee and expiry checks too', () => {
    const due = remindersDue(
      [
        card({
          billCheckDay: null,
          feeCheck: { month: 2, day: 29 },
          expiry: { month: 3, year: 2027 },
        }),
      ],
      [],
      '2027-02-28',
    )
    expect(due.map(({ kind, period }) => [kind, period])).toEqual([['fee', '2027']])
    const expiry = remindersDue(
      [card({ billCheckDay: null, expiry: { month: 3, year: 2027 } })],
      [],
      '2027-02-01',
    )
    expect(expiry.map(({ kind, period }) => [kind, period])).toEqual([['expiry', '2027-03']])
  })
})

describe('reminderMessage', () => {
  const due = (changes: Partial<DueReminder> = {}): DueReminder => ({
    cardId: 'card-1',
    kind: 'bill',
    period: '2027-03',
    dueOn: '2027-03-15',
    openUntil: '2027-04-14',
    round: 0,
    ...changes,
  })

  it('says whose card it is, to each of you', () => {
    expect(reminderMessage([due()], [card()], 'deon', names)).toEqual({
      title: 'A card check for today',
      body: 'Your Everyday ·· 4242: check the March bill is paid.',
      url: '/money/cards',
      tag: 'money-card-checks',
    })
    expect(reminderMessage([due()], [card()], 'ash', names)?.body).toBe(
      "Deon's Everyday ·· 4242: check the March bill is paid.",
    )
  })

  it('says when a check is still to do', () => {
    expect(reminderMessage([due({ round: 3 })], [card()], 'deon', names)?.body).toBe(
      'Your Everyday ·· 4242: still to do: check the March bill is paid.',
    )
  })

  it('puts several checks in one notification and counts the rest', () => {
    const four = ['2027-01', '2027-02', '2027-03', '2027-04'].map((period) => due({ period }))
    const message = reminderMessage(four, [card()], 'deon', names)
    expect(message?.title).toBe('4 card checks for today')
    expect(message?.body.split('\n')).toHaveLength(4)
    expect(message?.body).toMatch(/And 1 more in Money\.$/)
  })

  it('sends nothing for a card that is gone', () => {
    expect(reminderMessage([due({ cardId: 'gone' })], [card()], 'deon', names)).toBeNull()
  })
})
