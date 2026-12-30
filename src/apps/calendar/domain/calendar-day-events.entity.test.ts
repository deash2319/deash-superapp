import { describe, expect, it } from 'vitest'
import { addDays, dateKey } from './calendar-day.entity'
import {
  agendaDays,
  coversDay,
  eventsOnDay,
  nextEvent,
  timedPartsOn,
} from './calendar-day-events.entity'
import { skipOccurrence, type CalendarEvent } from './calendar-event.entity'
import { listedTimeLabel } from './calendar-label.entity'
import { summaryItems } from './calendar-summary.entity'
import { occursOnDayKey } from './calendar-zoned-day.entity'

/** 10pm on Friday 14 August 2026, unless a case says otherwise. */
const event = (over: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'party',
  title: 'party',
  badgeId: 'us',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 7, 14, 22),
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: null,
  createdAt: new Date(2026, 7, 1),
  ...over,
})

const aug = (day: number, hour = 0, minute = 0) => new Date(2026, 7, day, hour, minute)

// The screens read the phone's own clock and the summaries an explicit time zone. Giving both the
// same clock lets one table hold them to the same answers.
const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone

const onScreen = (one: CalendarEvent, day: Date) =>
  eventsOnDay([one], day).map((listed) => listedTimeLabel(listed, day))
const inSummary = (one: CalendarEvent, day: Date) =>
  summaryItems([one], [], [dateKey(day)], HERE).map((item) => item.time)

type Case = [name: string, event: CalendarEvent, days: Record<number, string[]>]

/** What each day of August 2026 shows for the event. */
const CASES: Case[] = [
  ['no end', event(), { 13: [], 14: ['10pm'], 15: [] }],
  ['ends 11:59pm', event({ endsAt: aug(14, 23, 59) }), { 14: ['10pm–11:59pm'], 15: [] }],
  ['ends 12am', event({ endsAt: aug(15) }), { 14: ['10pm–12am'], 15: [] }],
  ['ends 2am', event({ endsAt: aug(15, 2) }), { 14: ['10pm–2am'], 15: [] }],
  ['ends 6am', event({ endsAt: aug(15, 6) }), { 14: ['10pm–6am'], 15: [] }],
  [
    'ends a minute after 6am',
    event({ endsAt: aug(15, 6, 1) }),
    { 14: ['10pm–6:01am'], 15: ['until 6:01am'], 16: [] },
  ],
  [
    'ends 10am the next day',
    event({ endsAt: aug(15, 10) }),
    { 13: [], 14: ['10pm–10am'], 15: ['until 10am'], 16: [] },
  ],
  [
    'ends 10am two days later',
    event({ endsAt: aug(16, 10) }),
    { 14: ['10pm–10am'], 15: ['until Sun 10am'], 16: ['until 10am'], 17: [] },
  ],
  [
    'ends at midnight two days later',
    event({ endsAt: aug(16) }),
    { 14: ['10pm–12am'], 15: ['until 12am'], 16: [] },
  ],
  [
    'ends 2am two days later',
    event({ endsAt: aug(16, 2) }),
    { 14: ['10pm–2am'], 15: ['until Sun 2am'], 16: [] },
  ],
  [
    'weekly, ends 10am',
    event({ recurrence: 'weekly', endsAt: aug(15, 10) }),
    {
      14: ['10pm–10am'],
      15: ['until 10am'],
      20: [],
      21: ['10pm–10am'],
      22: ['until 10am'],
      23: [],
    },
  ],
  [
    'weekly, ends 2am',
    event({ recurrence: 'weekly', endsAt: aug(15, 2) }),
    { 21: ['10pm–2am'], 22: [] },
  ],
  [
    'daily, ends 10am: the night before and the one to come',
    event({ recurrence: 'daily', endsAt: aug(15, 10) }),
    { 14: ['10pm–10am'], 15: ['until 10am', '10pm–10am'], 16: ['until 10am', '10pm–10am'] },
  ],
  [
    'daily, with one night taken out',
    event({ recurrence: 'daily', endsAt: aug(15, 10), skippedDates: ['2026-08-15'] }),
    { 15: ['until 10am'], 16: ['10pm–10am'], 17: ['until 10am', '10pm–10am'] },
  ],
  [
    'daily, last night on the 15th',
    event({ recurrence: 'daily', endsAt: aug(15, 10), recursUntil: aug(15) }),
    { 15: ['until 10am', '10pm–10am'], 16: ['until 10am'], 17: [] },
  ],
]

describe('events past midnight', () => {
  it.each(CASES)('%s: the screens', (_, one, days) => {
    for (const [day, times] of Object.entries(days)) {
      expect(onScreen(one, aug(Number(day))), `August ${day}`).toEqual(times)
      expect(coversDay(one, aug(Number(day))), `August ${day}`).toBe(times.length > 0)
    }
  })

  it.each(CASES)('%s: the phone summaries', (_, one, days) => {
    for (const [day, times] of Object.entries(days)) {
      expect(inSummary(one, aug(Number(day))), `August ${day}`).toEqual(times)
      expect(occursOnDayKey(one, dateKey(aug(Number(day))), HERE)).toBe(times.length > 0)
    }
  })

  it('agrees on every day of two months, for every kind of event', () => {
    const others = [
      event({ isAllDay: true, startsAt: aug(14), endsAt: aug(17) }),
      event({ isAllDay: true, startsAt: aug(14), endsAt: aug(14), recurrence: 'weekly' }),
      event({ dayPeriod: 'pm', startsAt: aug(14), recurrence: 'weekly' }),
      event({ recurrence: 'monthly', endsAt: aug(16, 10) }),
      event({ recurrence: 'yearly', endsAt: aug(15, 7) }),
      event({ recurrence: 'monthly', startsAt: aug(31, 22), endsAt: new Date(2026, 8, 1, 10) }),
    ]
    for (const one of [...CASES.map(([, each]) => each), ...others]) {
      for (let ahead = 0; ahead < 62; ahead += 1) {
        const day = addDays(aug(1), ahead)
        const name = `${one.recurrence} until ${one.endsAt} on ${dateKey(day)}`
        expect(coversDay(one, day), name).toBe(occursOnDayKey(one, dateKey(day), HERE))
      }
    }
  })
})

describe('timedPartsOn', () => {
  it('cuts an event at each midnight, a 2am ending included', () => {
    const party = event({ endsAt: aug(15, 2) })
    expect(timedPartsOn(party, aug(13))).toBeNull()
    expect(timedPartsOn(party, aug(14, 9))).toEqual({
      startsAt: aug(14, 22),
      endsAt: aug(15),
      isCarriedOver: false,
    })
    expect(timedPartsOn(party, aug(15))).toEqual({
      startsAt: aug(15),
      endsAt: aug(15, 2),
      isCarriedOver: true,
    })
    expect(timedPartsOn(party, aug(16))).toBeNull()
  })

  it('fills a day the event runs right through', () => {
    expect(timedPartsOn(event({ endsAt: aug(16, 10) }), aug(15))).toEqual({
      startsAt: aug(15),
      endsAt: aug(16),
      isCarriedOver: true,
    })
  })

  it('has no part on the next day when the event ends exactly at midnight', () => {
    expect(timedPartsOn(event({ endsAt: aug(15) }), aug(15))).toBeNull()
  })

  it('keeps an event with no end open, on its own day only', () => {
    expect(timedPartsOn(event(), aug(14))).toMatchObject({ endsAt: null })
    expect(timedPartsOn(event(), aug(15))).toBeNull()
  })

  it('has no part for an event without a time', () => {
    expect(timedPartsOn(event({ isAllDay: true }), aug(14))).toBeNull()
    expect(timedPartsOn(event({ dayPeriod: 'pm' }), aug(14))).toBeNull()
  })
})

describe('eventsOnDay', () => {
  it('lists all-day events first, then what is still running, then by time', () => {
    const list = eventsOnDay(
      [
        event({ id: 'late', startsAt: aug(15, 21) }),
        event({ id: 'early', startsAt: aug(15, 8) }),
        event({ id: 'party', endsAt: aug(15, 10) }),
        event({ id: 'all', isAllDay: true, startsAt: aug(15) }),
      ],
      aug(15),
    )
    expect(list.map((listed) => listed.event.id)).toEqual(['all', 'party', 'early', 'late'])
  })

  it('gives a repeat still running the day it started, so taking it out takes that one', () => {
    const gym = event({ recurrence: 'weekly', endsAt: aug(15, 10) })
    const [listed] = eventsOnDay([gym], aug(22, 9))
    expect(listed).toMatchObject({ day: aug(21), isCarriedOver: true })
    expect(listed?.event.startsAt).toEqual(aug(21, 22))
    const skipped = { ...gym, skippedDates: skipOccurrence(gym, listed?.day ?? aug(1)) }
    expect(coversDay(skipped, aug(21))).toBe(false)
    expect(coversDay(skipped, aug(22))).toBe(false)
    expect(coversDay(skipped, aug(15))).toBe(true)
  })

  it('gives any other event the day it is listed under', () => {
    const trip = event({ isAllDay: true, startsAt: aug(14), endsAt: aug(17) })
    expect(eventsOnDay([trip], aug(16))).toEqual([
      { event: trip, day: aug(16), isCarriedOver: false },
    ])
  })
})

describe('agendaDays', () => {
  it('shows at least a week, longer to reach the furthest event', () => {
    expect(agendaDays([], aug(10, 12), 7)).toHaveLength(7)
    const trip = event({ isAllDay: true, startsAt: aug(20), endsAt: aug(22) })
    const days = agendaDays([trip], aug(10, 12), 7)
    expect(days).toHaveLength(13)
    expect(days.at(-1)).toEqual(aug(22))
  })

  it('reaches the last morning of a night that runs on, and no further', () => {
    const last = (endsAt: Date) =>
      agendaDays([event({ startsAt: aug(20, 22), endsAt })], aug(10), 7).at(-1)
    expect(last(aug(21, 10))).toEqual(aug(21))
    expect(last(aug(21, 2))).toEqual(aug(20))
  })
})

describe('nextEvent', () => {
  it('finds the next event that has not started', () => {
    const past = event({ id: 'lunch', startsAt: aug(10, 11) })
    const later = event({ id: 'dinner', startsAt: aug(10, 19) })
    expect(nextEvent([past, later], aug(10, 12))?.id).toBe('dinner')
    expect(nextEvent([past], aug(10, 12))).toBeNull()
  })

  it('passes over one that is still running from the day before', () => {
    const party = event({ endsAt: aug(16, 10) })
    expect(nextEvent([party], aug(15, 9))).toBeNull()
    const brunch = event({ id: 'brunch', startsAt: aug(16, 11) })
    expect(nextEvent([party, brunch], aug(15, 9))?.id).toBe('brunch')
  })
})
