import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from './calendar-event.entity'
import {
  anyTimeOf,
  layOutHours,
  openingMinute,
  slotBetween,
  weekOf,
} from './calendar-week-layout.entity'

const monday = new Date(2026, 11, 28)
const at = (day: number, hour: number, minutes = 0) => new Date(2026, 11, day, hour, minutes)

const event = (
  id: string,
  startsAt: Date,
  endsAt: Date | null,
  more: Partial<CalendarEvent> = {},
) =>
  ({
    id,
    title: id,
    badgeId: 'us',
    isAllDay: false,
    dayPeriod: null,
    startsAt,
    endsAt,
    recurrence: null,
    recursUntil: null,
    skippedDates: [],
    location: null,
    notes: null,
    link: null,
    createdBy: null,
    createdAt: startsAt,
    ...more,
  }) satisfies CalendarEvent

/** What a day's column shows, short enough to read in a test. */
const shown = (events: CalendarEvent[], day: Date) => {
  const { blocks, more } = layOutHours(events, day)
  return {
    blocks: blocks.map(({ listed, from, to, lane }) => [listed.event.id, from / 60, to / 60, lane]),
    more: more.map(({ from, count, foot }) => [from / 60, count, foot / 60]),
  }
}

describe('weekOf', () => {
  it('starts on the Monday on or before the day', () => {
    for (const day of [28, 30]) {
      const week = weekOf(at(day, 15))
      expect(week).toHaveLength(7)
      expect(week[0]).toEqual(monday)
      expect(week[6]).toEqual(new Date(2027, 0, 3))
    }
    expect(weekOf(new Date(2027, 0, 3, 23))[0]).toEqual(monday)
  })
})

describe('openingMinute', () => {
  const week = weekOf(monday)

  it('is 9am for a week with nothing early, or nothing on', () => {
    expect(openingMinute([], week)).toBe(9 * 60)
    expect(openingMinute([event('lunch', at(29, 12), null)], week)).toBe(9 * 60)
  })

  it('is an hour before the first event of the week when that is earlier', () => {
    const events = [event('run', at(31, 7, 30), null), event('bank', at(28, 9), null)]
    expect(openingMinute(events, week)).toBe(6.5 * 60)
    expect(openingMinute([event('flight', at(30, 0, 20), null)], week)).toBe(0)
  })

  it('goes by where an event starts, not by the end of a night or a plan with no time', () => {
    const events = [
      event('party', at(30, 22), at(31, 2)),
      event('trip', at(30, 0), at(31, 0), { isAllDay: true }),
      event('call', at(30, 0), null, { dayPeriod: 'am' }),
    ]
    expect(openingMinute(events, week)).toBe(9 * 60)
  })
})

describe('layOutHours', () => {
  it('places an event by its time, and gives one with no end an hour', () => {
    const events = [event('dinner', at(30, 19), at(30, 21, 30)), event('dentist', at(30, 10), null)]
    expect(shown(events, at(30, 0))).toEqual({
      blocks: [
        ['dentist', 10, 11, 0],
        ['dinner', 19, 21.5, 0],
      ],
      more: [],
    })
    const [dentist, dinner] = layOutHours(events, at(30, 0)).blocks
    expect(dentist?.hasEnd).toBe(false)
    expect(dinner?.hasEnd).toBe(true)
  })

  it('goes on in the next column past midnight, 2am endings included', () => {
    const party = event('party', at(30, 21), at(31, 2))
    expect(shown([party], at(30, 0)).blocks).toEqual([['party', 21, 24, 0]])
    expect(shown([party], at(31, 0)).blocks).toEqual([['party', 0, 2, 0]])
    const [early] = layOutHours([party], at(31, 0)).blocks
    // Opening or taking it out has to mean the night it started.
    expect(early?.listed).toMatchObject({ day: at(30, 0), isCarriedOver: true })
  })

  it('stops an hour with no end at midnight, and keeps a short one tall enough to press', () => {
    expect(shown([event('late', at(30, 23, 40), null)], at(30, 0)).blocks).toEqual([
      ['late', 23.5, 24, 0],
    ])
    expect(shown([event('call', at(30, 15), at(30, 15, 10))], at(30, 0)).blocks).toEqual([
      ['call', 15, 15.5, 0],
    ])
  })

  it('leaves out what has no time', () => {
    const events = [
      event('trip', at(30, 0), at(31, 0), { isAllDay: true }),
      event('call', at(30, 0), null, { dayPeriod: 'pm' }),
    ]
    expect(shown(events, at(30, 0))).toEqual({ blocks: [], more: [] })
  })

  it('lays the later of two over the earlier, and starts again once both are over', () => {
    const events = [
      event('pottery', at(30, 10), at(30, 12)),
      event('manicure', at(30, 11), at(30, 13)),
      event('lunch', at(30, 12), at(30, 13)),
      event('nap', at(30, 13), at(30, 14)),
    ]
    expect(shown(events, at(30, 0)).blocks).toEqual([
      ['pottery', 10, 12, 0],
      ['manicure', 11, 13, 1],
      ['lunch', 12, 13, 0],
      ['nap', 13, 14, 0],
    ])
  })

  it('shows two of three or more at once and counts the rest', () => {
    const events = ['a', 'b', 'c', 'd'].map((id) => event(id, at(30, 10), at(30, 12)))
    const later = event('e', at(30, 11), at(30, 13))
    expect(shown([...events, later], at(30, 0))).toEqual({
      blocks: [
        ['a', 10, 12, 0],
        ['b', 10, 12, 1],
      ],
      more: [[10, 3, 12]],
    })
  })

  it('puts a repeat on each of its days', () => {
    const gym = event('gym', at(1, 7), at(1, 8), { recurrence: 'weekly' })
    const [block] = layOutHours([gym], at(29, 0)).blocks
    expect(block?.listed.day).toEqual(at(29, 0))
    expect(shown([gym], at(30, 0)).blocks).toEqual([])
  })
})

describe('anyTimeOf', () => {
  it('keeps what has no hour, with as many lines as the fullest day needs', () => {
    const week = weekOf(monday)
    const trip = event('trip', at(30, 0), new Date(2027, 0, 2), { isAllDay: true })
    const call = event('call', at(30, 0), null, { dayPeriod: 'pm' })
    const dinner = event('dinner', at(30, 19), null)
    const laid = anyTimeOf([trip, call, dinner], week)
    expect(laid.lines).toBe(2)
    expect(laid.bars).toMatchObject([{ event: { id: 'trip' }, from: 2, to: 5, line: 0 }])
    expect(laid.cells[2]?.rows).toMatchObject([{ listed: { event: { id: 'call' } }, line: 1 }])
    expect(anyTimeOf([dinner], week).lines).toBe(1)
  })

  it('stops at three lines and counts the rest', () => {
    const events = ['a', 'b', 'c', 'd', 'e'].map((id) =>
      event(id, at(30, 0), at(30, 0), { isAllDay: true }),
    )
    const laid = anyTimeOf(events, weekOf(monday))
    expect(laid.lines).toBe(3)
    expect(laid.cells[2]).toMatchObject({ more: 3 })
  })
})

describe('slotBetween', () => {
  it('starts on the half hour that was pressed and lasts an hour', () => {
    expect(slotBetween(at(30, 0), 14 * 60 + 40)).toEqual({
      startsAt: at(30, 14, 30),
      endsAt: at(30, 15, 30),
    })
    // An hour that would run past midnight ends there.
    expect(slotBetween(at(30, 0), 23 * 60 + 50)).toEqual({
      startsAt: at(30, 23, 30),
      endsAt: at(31, 0),
    })
  })

  it('takes every half hour a drag touched, either way', () => {
    const slot = { startsAt: at(30, 14), endsAt: at(30, 16, 30) }
    expect(slotBetween(at(30, 0), 14 * 60 + 5, 16 * 60 + 10)).toEqual(slot)
    expect(slotBetween(at(30, 0), 16 * 60 + 10, 14 * 60 + 5)).toEqual(slot)
  })
})
