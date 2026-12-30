import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from './calendar-event.entity'
import { listMonths, listRowTime, listUntil, nextListedDay } from './calendar-list.entity'

const at = (month: number, day: number, hour = 0, minute = 0) =>
  new Date(2026, month - 1, day, hour, minute)

const plan = (fields: Partial<CalendarEvent> & Pick<CalendarEvent, 'id' | 'startsAt'>) =>
  ({
    title: fields.id,
    badgeId: 'b1',
    isAllDay: false,
    dayPeriod: null,
    endsAt: null,
    recurrence: null,
    recursUntil: null,
    skippedDates: [],
    location: null,
    notes: null,
    link: null,
    createdBy: null,
    createdAt: fields.startsAt,
    ...fields,
  }) satisfies CalendarEvent

/** The list as "month: day time title" lines, to read a case at a glance. */
const written = (events: readonly CalendarEvent[], from: Date, until: Date) =>
  listMonths(events, from, until).flatMap(({ heading, days }) => [
    heading,
    ...days.flatMap(({ day, rows }) =>
      rows.map((row) => `${day.getDate()} ${listRowTime(row, day)} ${row.event.title}`),
    ),
  ])

describe('listMonths', () => {
  it('heads each month and skips empty days and months', () => {
    const events = [
      plan({ id: 'dinner', startsAt: at(8, 12, 19) }),
      plan({ id: 'dentist', startsAt: at(8, 12), dayPeriod: 'am' }),
      plan({ id: 'flight', startsAt: at(10, 2, 8, 30) }),
    ]
    expect(written(events, at(8, 10), at(10, 31))).toEqual([
      'August 2026',
      '12 am dentist',
      '12 7pm dinner',
      'October 2026',
      '2 8:30am flight',
    ])
  })

  it('shows an event of several days once, by when it ends', () => {
    const trip = plan({ id: 'trip', isAllDay: true, startsAt: at(8, 30), endsAt: at(9, 2) })
    expect(written([trip], at(8, 10), at(9, 30))).toEqual(['August 2026', '30 until Sep 2 trip'])
  })

  it('shows one that is already under way today', () => {
    const trip = plan({ id: 'trip', isAllDay: true, startsAt: at(8, 8), endsAt: at(8, 12) })
    expect(written([trip], at(8, 10), at(8, 31))).toEqual(['August 2026', '10 until Aug 12 trip'])
  })

  it('shows a night that runs into the morning once, or this morning when it began last night', () => {
    const night = plan({ id: 'stayover', startsAt: at(8, 11, 22), endsAt: at(8, 12, 10) })
    expect(written([night], at(8, 10), at(8, 31))).toEqual(['August 2026', '11 10pm–10am stayover'])
    expect(written([night], at(8, 12), at(8, 31))).toEqual([
      'August 2026',
      '12 until 10am stayover',
    ])
  })

  it('shows each day of a repeat', () => {
    const gym = plan({ id: 'gym', startsAt: at(8, 3, 7), recurrence: 'weekly' })
    expect(written([gym], at(8, 10), at(8, 24))).toEqual([
      'August 2026',
      '10 7am gym',
      '17 7am gym',
      '24 7am gym',
    ])
  })
})

describe('listUntil', () => {
  it('reaches the furthest one-off, and at least so many days', () => {
    expect(listUntil([], at(8, 10), 60)).toEqual(at(10, 8))
    const wedding = plan({ id: 'wedding', startsAt: at(12, 5, 15) })
    expect(listUntil([wedding], at(8, 10), 60)).toEqual(at(12, 5))
  })
})

describe('nextListedDay', () => {
  const months = listMonths(
    [
      plan({ id: 'dinner', startsAt: at(8, 12, 19) }),
      plan({ id: 'flight', startsAt: at(10, 2, 8) }),
    ],
    at(8, 10),
    at(10, 31),
  )

  it('is the day itself when it has something on, or the next that has', () => {
    expect(nextListedDay(months, at(8, 12))).toEqual(at(8, 12))
    expect(nextListedDay(months, at(8, 13))).toEqual(at(10, 2))
  })

  it('is null when nothing comes after it', () => {
    expect(nextListedDay(months, at(10, 3))).toBeNull()
  })
})
