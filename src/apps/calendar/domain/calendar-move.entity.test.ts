import { describe, expect, it } from 'vitest'
import { dateKey } from './calendar-day.entity'
import { eventsOnDay, type ListedEvent } from './calendar-day-events.entity'
import { draftOf, fallsOnDay, type CalendarEvent } from './calendar-event.entity'
import {
  atTimeOf,
  endingAt,
  isSameTime,
  moveLabel,
  movedSeries,
  occurrenceDraft,
  shiftedBy,
  withMove,
} from './calendar-move.entity'

const at = (day: number, hour = 0, minutes = 0, month = 7) =>
  new Date(2026, month, day, hour, minutes)

const event = (more: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'dinner',
  title: 'dinner',
  badgeId: 'us',
  isAllDay: false,
  dayPeriod: null,
  startsAt: at(14, 19),
  endsAt: at(14, 21),
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: 'the harbour',
  notes: null,
  link: null,
  createdBy: null,
  createdAt: at(1),
  ...more,
})

const listedOn = (item: CalendarEvent, day: Date): ListedEvent => {
  const [listed] = eventsOnDay([item], day)
  if (!listed) throw new Error('Not on that day')
  return listed
}

describe('occurrenceDraft', () => {
  it('is the event itself, or one day of a repeat as a one-off', () => {
    expect(occurrenceDraft(listedOn(event(), at(14)))).toEqual(draftOf(event()))
    const weekly = event({ recurrence: 'weekly', recursUntil: at(30, 0, 0, 8) })
    expect(occurrenceDraft(listedOn(weekly, at(28)))).toEqual({
      ...draftOf(event()),
      startsAt: at(28, 19),
      endsAt: at(28, 21),
    })
  })

  it('puts an all-day repeat on the day that was picked, not on its first', () => {
    const birthday = event({
      isAllDay: true,
      startsAt: at(14),
      endsAt: at(14),
      recurrence: 'weekly',
    })
    expect(occurrenceDraft(listedOn(birthday, at(21)))).toMatchObject({
      startsAt: at(21),
      endsAt: at(21),
      recurrence: null,
    })
  })
})

describe('shiftedBy', () => {
  it('moves the day and the time, and keeps the length', () => {
    expect(shiftedBy(draftOf(event()), { days: 2, minutes: 45 })).toMatchObject({
      startsAt: at(16, 19, 45),
      endsAt: at(16, 21, 45),
    })
    expect(shiftedBy(draftOf(event({ endsAt: null })), { days: -1 })).toMatchObject({
      startsAt: at(13, 19),
      endsAt: null,
    })
  })

  it('keeps the start on its day, however far it is pulled', () => {
    expect(shiftedBy(draftOf(event()), { minutes: -1300 })).toMatchObject({
      startsAt: at(14, 0),
      endsAt: at(14, 2),
    })
    expect(shiftedBy(draftOf(event()), { minutes: 600 })).toMatchObject({
      startsAt: at(14, 23, 45),
      endsAt: at(15, 1, 45),
    })
  })

  it('moves days whole, whatever the minutes', () => {
    const trip = event({ isAllDay: true, startsAt: at(14), endsAt: at(16) })
    expect(shiftedBy(draftOf(trip), { days: 3, minutes: 30 })).toMatchObject({
      startsAt: at(17),
      endsAt: at(19),
    })
    const call = event({ dayPeriod: 'pm', startsAt: at(14), endsAt: null })
    expect(shiftedBy(draftOf(call), { days: 1, minutes: 30 })).toMatchObject({
      dayPeriod: 'pm',
      startsAt: at(15),
    })
  })
})

describe('atTimeOf', () => {
  it('gives an event with no hour the one it is dropped on, in quarter hours', () => {
    const call = draftOf(event({ dayPeriod: 'pm', startsAt: at(14), endsAt: null }))
    expect(atTimeOf(call, at(15), 14 * 60 + 38)).toMatchObject({
      isAllDay: false,
      dayPeriod: null,
      startsAt: at(15, 14, 30),
      endsAt: null,
    })
    const allDay = draftOf(event({ isAllDay: true, startsAt: at(14), endsAt: at(14) }))
    expect(atTimeOf(allDay, at(14), 24 * 60)).toMatchObject({
      isAllDay: false,
      startsAt: at(14, 23, 45),
      endsAt: null,
    })
  })
})

describe('endingAt', () => {
  it('sets the end in quarter hours, never before a quarter hour in', () => {
    const dinner = draftOf(event())
    expect(endingAt(dinner, at(14), 22 * 60 + 40)).toMatchObject({ endsAt: at(14, 22, 45) })
    expect(endingAt(dinner, at(14), 12 * 60)).toMatchObject({ endsAt: at(14, 19, 15) })
    expect(endingAt(dinner, at(14), 24 * 60)).toMatchObject({ endsAt: at(15) })
    expect(endingAt(draftOf(event({ endsAt: null })), at(14), 20 * 60)).toMatchObject({
      endsAt: at(14, 20),
    })
  })

  it('ends a night on the morning it is dragged on', () => {
    const party = draftOf(event({ startsAt: at(14, 22), endsAt: at(15, 2) }))
    expect(endingAt(party, at(15), 3 * 60)).toMatchObject({ endsAt: at(15, 3) })
  })
})

describe('isSameTime', () => {
  it('compares only when an event is', () => {
    const dinner = draftOf(event())
    expect(isSameTime(dinner, { ...dinner, title: 'late dinner' })).toBe(true)
    expect(isSameTime(dinner, shiftedBy(dinner, { minutes: 15 }))).toBe(false)
    expect(isSameTime(dinner, { ...dinner, endsAt: null })).toBe(false)
  })
})

describe('withMove', () => {
  it('shows the event where it would go', () => {
    const dinner = event()
    const draft = shiftedBy(draftOf(dinner), { days: 1 })
    const shown = withMove([dinner], listedOn(dinner, at(14)), draft)
    expect(eventsOnDay(shown, at(14))).toEqual([])
    expect(eventsOnDay(shown, at(15))).toMatchObject([{ event: { id: 'dinner' } }])
  })

  it('takes only the picked day out of a repeat', () => {
    const gym = event({ recurrence: 'weekly' })
    const listed = listedOn(gym, at(21))
    const shown = withMove([gym], listed, shiftedBy(occurrenceDraft(listed), { days: 1 }))
    expect(eventsOnDay(shown, at(21))).toEqual([])
    expect(eventsOnDay(shown, at(22))).toHaveLength(1)
    expect(eventsOnDay(shown, at(28))).toHaveLength(1)
  })
})

describe('movedSeries', () => {
  const move = (series: CalendarEvent, day: Date, by: { days?: number; minutes?: number }) => {
    const target = shiftedBy(occurrenceDraft(listedOn(series, day)), by)
    const moved = movedSeries(series, day, target)
    return { ...series, ...moved.draft, skippedDates: moved.skippedDates }
  }

  it('shifts the start, the end, the last day and every day taken out', () => {
    const gym = event({
      startsAt: at(3, 19),
      endsAt: at(3, 20),
      recurrence: 'weekly',
      recursUntil: at(31),
      skippedDates: ['2026-08-17'],
    })
    expect(move(gym, at(10), { days: 2, minutes: 30 })).toMatchObject({
      startsAt: at(5, 19, 30),
      endsAt: at(5, 20, 30),
      recurrence: 'weekly',
      recursUntil: at(2, 0, 0, 8),
      skippedDates: ['2026-08-19'],
      location: 'the harbour',
    })
  })

  it('changes the length of every one', () => {
    const gym = event({ startsAt: at(3, 19), endsAt: at(3, 20), recurrence: 'weekly' })
    const target = endingAt(occurrenceDraft(listedOn(gym, at(10))), at(10), 21 * 60)
    expect(movedSeries(gym, at(10), target).draft).toMatchObject({
      startsAt: at(3, 19),
      endsAt: at(3, 21),
    })
  })

  it('can go back exactly', () => {
    const gym = event({
      startsAt: at(3, 19),
      endsAt: at(3, 20),
      recurrence: 'weekly',
      recursUntil: at(31),
      skippedDates: ['2026-08-17'],
    })
    const there = move(gym, at(10), { days: -3, minutes: -15 })
    expect(move(there, at(7), { days: 3, minutes: 15 })).toEqual(gym)
  })

  it('lands a monthly or yearly one on the day it was dropped, in months of any length', () => {
    // 30 November; the 30 January one goes to 1 February.
    const rent = event({
      startsAt: new Date(2026, 10, 30, 9),
      endsAt: null,
      recurrence: 'monthly',
      skippedDates: ['2026-12-30'],
    })
    const moved = move(rent, new Date(2027, 0, 30), { days: 2 })
    expect(moved.startsAt).toEqual(new Date(2026, 11, 1, 9))
    expect(moved.skippedDates).toEqual(['2027-01-01'])
    expect(fallsOnDay(moved, new Date(2027, 1, 1))).toBe(true)

    const anniversary = event({
      isAllDay: true,
      startsAt: new Date(2024, 1, 28),
      endsAt: new Date(2024, 1, 28),
      recurrence: 'yearly',
    })
    const later = move(anniversary, new Date(2027, 1, 28), { days: 1 })
    expect(dateKey(later.startsAt)).toBe('2024-03-01')
    expect(fallsOnDay(later, new Date(2027, 2, 1))).toBe(true)
  })

  it('gives every repeat with no hour the time it is dropped on', () => {
    const call = event({ dayPeriod: 'pm', startsAt: at(3), endsAt: null, recurrence: 'weekly' })
    const target = atTimeOf(occurrenceDraft(listedOn(call, at(10))), at(11), 15 * 60)
    expect(movedSeries(call, at(10), target).draft).toMatchObject({
      dayPeriod: null,
      startsAt: at(4, 15),
      endsAt: null,
    })
  })
})

describe('moveLabel', () => {
  it('names the day, and the time when there is one', () => {
    expect(moveLabel(draftOf(event()))).toBe('Fri, Aug 14, 7pm')
    expect(moveLabel(draftOf(event({ dayPeriod: 'am', startsAt: at(14), endsAt: null })))).toBe(
      'Fri, Aug 14, am',
    )
    const trip = event({ isAllDay: true, startsAt: at(14), endsAt: at(16) })
    expect(moveLabel(draftOf(trip))).toBe('Aug 14 – 16')
    expect(moveLabel({ ...draftOf(trip), endsAt: at(14) })).toBe('Fri, Aug 14')
  })
})
