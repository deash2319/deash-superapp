import { describe, expect, it } from 'vitest'
import {
  agendaDays,
  coversDay,
  draftOf,
  eventDraftSchema,
  eventsOnDay,
  isKiv,
  nextEvent,
  occurrenceOn,
  skipOccurrence,
  type CalendarEvent,
} from './calendar-event.entity'

const event = (over: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e1',
  title: 'dinner',
  badgeId: 'b1',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 7, 10, 19),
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

describe('coversDay', () => {
  it('puts a timed event on its own day only', () => {
    const dinner = event({})
    expect(coversDay(dinner, new Date(2026, 7, 10))).toBe(true)
    expect(coversDay(dinner, new Date(2026, 7, 11))).toBe(false)
  })

  it('spreads an all-day event over every day of its range', () => {
    const trip = event({
      isAllDay: true,
      startsAt: new Date(2026, 7, 10),
      endsAt: new Date(2026, 7, 15),
    })
    expect(coversDay(trip, new Date(2026, 7, 9))).toBe(false)
    expect(coversDay(trip, new Date(2026, 7, 12))).toBe(true)
    expect(coversDay(trip, new Date(2026, 7, 15))).toBe(true)
    expect(coversDay(trip, new Date(2026, 7, 16))).toBe(false)
  })

  it('repeats daily from the first day, never before', () => {
    const gym = event({ recurrence: 'daily' })
    expect(coversDay(gym, new Date(2026, 7, 9))).toBe(false)
    expect(coversDay(gym, new Date(2027, 0, 1))).toBe(true)
  })

  it('repeats weekly on the same weekday', () => {
    const gym = event({ recurrence: 'weekly' }) // a Monday
    expect(coversDay(gym, new Date(2026, 7, 17))).toBe(true)
    expect(coversDay(gym, new Date(2026, 7, 18))).toBe(false)
  })

  it('repeats monthly and yearly on the same date', () => {
    expect(coversDay(event({ recurrence: 'monthly' }), new Date(2026, 8, 10))).toBe(true)
    expect(coversDay(event({ recurrence: 'monthly' }), new Date(2026, 8, 11))).toBe(false)
    expect(coversDay(event({ recurrence: 'yearly' }), new Date(2027, 7, 10))).toBe(true)
    expect(coversDay(event({ recurrence: 'yearly' }), new Date(2027, 8, 10))).toBe(false)
  })

  it('stops after the until date and skips removed days', () => {
    const gym = event({
      recurrence: 'daily',
      recursUntil: new Date(2026, 7, 20),
      skippedDates: ['2026-08-12'],
    })
    expect(coversDay(gym, new Date(2026, 7, 12))).toBe(false)
    expect(coversDay(gym, new Date(2026, 7, 20))).toBe(true)
    expect(coversDay(gym, new Date(2026, 7, 21))).toBe(false)
  })
})

describe('all-day repeats', () => {
  const allDay = (recurrence: CalendarEvent['recurrence']) =>
    event({
      isAllDay: true,
      recurrence,
      startsAt: new Date(2026, 7, 10),
      endsAt: new Date(2026, 7, 10),
    })

  it.each([
    ['weekly', new Date(2026, 7, 24)],
    ['monthly', new Date(2026, 9, 10)],
    ['yearly', new Date(2028, 7, 10)],
  ] as const)('takes out the day asked for and keeps the first (%s)', (recurrence, day) => {
    const series = allDay(recurrence)
    const skipped = { ...series, skippedDates: skipOccurrence(series, day) }
    expect(coversDay(skipped, day)).toBe(false)
    expect(coversDay(skipped, series.startsAt)).toBe(true)
  })

  // Not a rule anyone chose: a record of what happens today, for whoever changes it.
  it('skips the months that have no 31st', () => {
    const rent = event({ recurrence: 'monthly', startsAt: new Date(2026, 7, 31, 9) })
    const september = Array.from({ length: 30 }, (_, index) => new Date(2026, 8, index + 1))
    expect(september.some((day) => coversDay(rent, day))).toBe(false)
    expect(coversDay(rent, new Date(2026, 9, 31))).toBe(true)
  })
})

describe('draftOf', () => {
  it('keeps what can be edited and leaves the rest of the row out', () => {
    const gym = event({ recurrence: 'weekly', skippedDates: ['2026-08-17'], notes: 'towel' })
    const draft = draftOf(gym)
    expect(eventDraftSchema.parse(draft)).toEqual(draft)
    expect(draft).toMatchObject({ title: 'dinner', recurrence: 'weekly', notes: 'towel' })
    expect(Object.keys(draft)).not.toEqual(expect.arrayContaining(['skippedDates']))
    expect(Object.keys(draft).sort()).toEqual(Object.keys(eventDraftSchema.parse(gym)).sort())
  })
})

describe('occurrences', () => {
  it('moves a repeat to the day shown, keeping its time and length', () => {
    const gym = event({ recurrence: 'weekly', endsAt: new Date(2026, 7, 10, 20, 30) })
    const shown = occurrenceOn(gym, new Date(2026, 7, 17))
    expect(shown.startsAt).toEqual(new Date(2026, 7, 17, 19))
    expect(shown.endsAt).toEqual(new Date(2026, 7, 17, 20, 30))
  })

  it('lists a day with all-day events first, then by time', () => {
    const list = eventsOnDay(
      [
        event({ id: 'late', startsAt: new Date(2026, 7, 10, 21) }),
        event({ id: 'all', isAllDay: true, startsAt: new Date(2026, 7, 10) }),
        event({ id: 'early', startsAt: new Date(2026, 7, 10, 8) }),
      ],
      new Date(2026, 7, 10),
    )
    expect(list.map((e) => e.id)).toEqual(['all', 'early', 'late'])
  })

  it('skips one repeat by adding its day once', () => {
    const gym = event({ recurrence: 'daily', skippedDates: ['2026-08-11'] })
    expect(skipOccurrence(gym, new Date(2026, 7, 12, 19))).toEqual(['2026-08-11', '2026-08-12'])
    expect(skipOccurrence(gym, new Date(2026, 7, 11))).toEqual(['2026-08-11'])
  })
})

describe('agenda and next event', () => {
  const today = new Date(2026, 7, 10, 12)

  it('shows at least a week, longer to reach the furthest event', () => {
    expect(agendaDays([], today, 7)).toHaveLength(7)
    const trip = event({
      isAllDay: true,
      startsAt: new Date(2026, 7, 20),
      endsAt: new Date(2026, 7, 22),
    })
    const days = agendaDays([trip], today, 7)
    expect(days).toHaveLength(13)
    expect(days.at(-1)).toEqual(new Date(2026, 7, 22))
  })

  it('finds the next event that has not started', () => {
    const past = event({ id: 'lunch', startsAt: new Date(2026, 7, 10, 11) })
    const later = event({ id: 'dinner', startsAt: new Date(2026, 7, 10, 19) })
    expect(nextEvent([past, later], today)?.id).toBe('dinner')
    expect(nextEvent([past], today)).toBeNull()
  })
})

describe('event drafts', () => {
  const draft = {
    title: ' dinner ',
    badgeId: 'b1',
    isAllDay: false,
    dayPeriod: null,
    startsAt: new Date(2026, 7, 10, 19),
    endsAt: null,
    recurrence: null,
    recursUntil: null,
    location: '',
    notes: null,
    link: '',
  }

  it('trims text and turns empty extras into nothing', () => {
    const parsed = eventDraftSchema.parse(draft)
    expect(parsed.title).toBe('dinner')
    expect(parsed.location).toBeNull()
    expect(parsed.link).toBeNull()
  })

  it('rejects impossible events', () => {
    expect(eventDraftSchema.safeParse({ ...draft, title: ' ' }).success).toBe(false)
    expect(eventDraftSchema.safeParse({ ...draft, isAllDay: true, dayPeriod: 'am' }).success).toBe(
      false,
    )
    expect(
      eventDraftSchema.safeParse({ ...draft, endsAt: new Date(2026, 7, 10, 18) }).success,
    ).toBe(false)
    expect(
      eventDraftSchema.safeParse({ ...draft, recursUntil: new Date(2026, 8, 1) }).success,
    ).toBe(false)
    expect(eventDraftSchema.safeParse({ ...draft, link: 'javascript:alert(1)' }).success).toBe(
      false,
    )
  })
})

it('spots tentative "kiv" plans', () => {
  expect(isKiv('dinner kiv')).toBe(true)
  expect(isKiv('kivi farm')).toBe(false)
})
