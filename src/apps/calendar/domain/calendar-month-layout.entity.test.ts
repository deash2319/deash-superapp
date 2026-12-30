import { describe, expect, it } from 'vitest'
import { addDays } from './calendar-day.entity'
import type { CalendarEvent } from './calendar-event.entity'
import { layOutWeek, monthWeeks } from './calendar-month-layout.entity'

// Monday 10 August 2026.
const monday = new Date(2026, 7, 10)
const week = Array.from({ length: 7 }, (_, index) => addDays(monday, index))

const plan = (
  title: string,
  from: number,
  fields: Partial<CalendarEvent> & { hour?: number; days?: number } = {},
): CalendarEvent => {
  const { hour, days, ...rest } = fields
  const startsAt = addDays(monday, from)
  if (hour !== undefined) startsAt.setHours(hour)
  return {
    id: title,
    title,
    badgeId: 'b1',
    isAllDay: days !== undefined,
    dayPeriod: null,
    startsAt,
    endsAt: days === undefined ? null : addDays(monday, from + days - 1),
    recurrence: null,
    recursUntil: null,
    skippedDates: [],
    location: null,
    notes: null,
    link: null,
    createdBy: null,
    createdAt: startsAt,
    ...rest,
  }
}

const barsOf = (events: readonly CalendarEvent[], lines = 4) =>
  layOutWeek(events, week, lines).bars.map(
    ({ event, from, to, line }) => `${event.title} ${from}-${to} line ${line}`,
  )

const cellOf = (events: readonly CalendarEvent[], index: number, lines = 4) => {
  const cell = layOutWeek(events, week, lines).cells[index]
  if (!cell) throw new Error('A week has seven days')
  return {
    rows: cell.rows.map(({ listed, line }) => `${line} ${listed.event.title}`),
    more: cell.more,
  }
}

describe('monthWeeks', () => {
  it('starts on the Monday before the 1st and leaves out weeks of other months', () => {
    const weeks = monthWeeks(2026, 11)
    expect(weeks).toHaveLength(5)
    expect(weeks[0]?.[0]).toEqual(new Date(2026, 10, 30))
    expect(weeks[4]?.[6]).toEqual(new Date(2027, 0, 3))
    // 1 February 2027 is a Monday and the month has 28 days.
    expect(monthWeeks(2027, 1)).toHaveLength(4)
    expect(monthWeeks(2026, 7)).toHaveLength(6)
  })
})

describe('layOutWeek', () => {
  it('draws an event of several days as one bar, cut at the ends of the week', () => {
    const { bars } = layOutWeek(
      [plan('trip', 4, { days: 6 }), plan('visit', -3, { days: 5 })],
      week,
      4,
    )
    expect(bars).toMatchObject([
      { event: { title: 'visit' }, from: 0, to: 1, startsBefore: true, endsAfter: false },
      { event: { title: 'trip' }, from: 4, to: 6, startsBefore: false, endsAfter: true },
    ])
  })

  it('puts bars that meet on lines of their own, and reuses a line once it is free', () => {
    expect(
      barsOf([
        plan('a', 0, { days: 3 }),
        plan('b', 2, { days: 3 }),
        plan('c', 3, { days: 2 }),
        plan('single', 1, { days: 1 }),
      ]),
    ).toEqual(['a 0-2 line 0', 'b 2-4 line 1', 'c 3-4 line 0'])
  })

  it('lists a day’s own events round its bars, all-day first', () => {
    const events = [
      plan('b', 1, { days: 2 }),
      plan('dinner', 1, { hour: 19 }),
      plan('birthday', 1, { days: 1 }),
      plan('coffee', 1, { hour: 9 }),
    ]
    expect(cellOf(events, 1)).toEqual({ rows: ['1 birthday', '2 coffee', '3 dinner'], more: 0 })
    expect(cellOf(events, 0)).toEqual({ rows: [], more: 0 })
  })

  it('says how many more there are when five things meet in one day', () => {
    const five = [8, 10, 12, 15, 19].map((hour) => plan(`at ${hour}`, 3, { hour }))
    expect(cellOf(five, 3)).toEqual({ rows: ['0 at 8', '1 at 10', '2 at 12'], more: 2 })
    expect(cellOf(five, 3, 5)).toEqual({
      rows: ['0 at 8', '1 at 10', '2 at 12', '3 at 15', '4 at 19'],
      more: 0,
    })
  })

  it('counts a bar with no line left in every day it covers', () => {
    const events = [plan('a', 0, { days: 7 }), plan('b', 0, { days: 7 }), plan('c', 5, { days: 2 })]
    expect(barsOf(events, 3)).toEqual(['a 0-6 line 0', 'b 0-6 line 1'])
    expect(cellOf(events, 4, 3).more).toBe(0)
    expect(cellOf(events, 5, 3).more).toBe(1)
  })

  it('counts a night that is still running in the morning on that morning too', () => {
    const night = plan('stayover', 1, { hour: 22, endsAt: new Date(2026, 7, 12, 10) })
    expect(cellOf([night], 2).rows).toEqual(['0 stayover'])
  })
})
