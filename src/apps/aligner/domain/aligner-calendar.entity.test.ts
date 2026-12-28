import { expect, it } from 'vitest'
import {
  calendarDay,
  calendarMonth,
  calendarWeek,
  dayFromKey,
  goalCount,
  rateWear,
  ratingLabels,
  timeOutLeft,
  trayColour,
  trayRecaps,
  type CalendarInput,
} from './aligner-calendar.entity'

const dec = (day: number, hour = 0, minute = 0) => new Date(2026, 11, day, hour, minute)
const out = (id: string, startedAt: Date, endedAt: Date | null) => ({
  id,
  treatmentId: 't1',
  startedAt,
  endedAt,
})
const change = (tray: number, startedAt: Date) => ({
  id: `c${tray}`,
  treatmentId: 't1',
  tray,
  startedAt,
})
const treatment = {
  id: 't1',
  wearerId: 'w1',
  startedAt: dec(7, 9),
  trayStartedAt: dec(21, 20),
  totalTrays: 23,
  currentTray: 3,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}
const base: CalendarInput = {
  treatment,
  trayChanges: [change(1, dec(7, 9)), change(2, dec(14, 20)), change(3, dec(21, 20))],
  breaks: [
    out('a', dec(8, 12), dec(8, 14)),
    out('b', dec(9, 12), dec(9, 14, 1)),
    out('c', dec(10, 12), dec(10, 16)),
    out('d', dec(11, 12), dec(11, 16, 1)),
    out('e', dec(12, 23), dec(13, 3)),
  ],
  now: dec(22, 11),
}
const face = (day: number, input = base) => calendarDay(input, dec(day)).face

it('rates 22h as goal, 20h as close and anything less as short', () => {
  expect([rateWear(1320, 22), rateWear(1319, 22), rateWear(1200, 22), rateWear(1199, 22)]).toEqual([
    'goal',
    'close',
    'close',
    'short',
  ])
})

it('follows a changed goal', () => {
  expect([rateWear(1200, 20), rateWear(1080, 20), rateWear(1079, 20), rateWear(0, 1)]).toEqual([
    'goal',
    'close',
    'short',
    'close',
  ])
})

it('gives each day its face', () => {
  expect([6, 7, 8, 9, 10, 11, 14, 22, 23].map((d) => face(d))).toEqual([
    'outside',
    'partial',
    'goal',
    'close',
    'close',
    'short',
    'unlogged',
    'today',
    'outside',
  ])
})

it('splits a break over midnight between its two days', () => {
  expect([calendarDay(base, dec(12)).wornMinutes, calendarDay(base, dec(13)).wornMinutes]).toEqual([
    23 * 60,
    21 * 60,
  ])
})

it('gives a change day to the new tray', () => {
  expect([13, 14, 20, 21, 22].map((d) => calendarDay(base, dec(d)).tray)).toEqual([1, 2, 2, 3, 3])
})

it('starts months on a Monday', () => {
  const month = calendarMonth(base, dec(15))
  expect(month).toHaveLength(32)
  expect(month[0]).toBeNull()
  expect(month[1]?.date).toEqual(dec(1))
})

it('shows Monday to Sunday of this week', () => {
  expect(calendarWeek(base).map((d) => d.date.getDate())).toEqual([21, 22, 23, 24, 25, 26, 27])
  expect(calendarWeek({ ...base, now: dec(27, 11) })[0]?.date).toEqual(dec(21))
})

it('shows the week of any day it is given', () => {
  expect(calendarWeek(base, dec(10, 9)).map((d) => d.date.getDate())).toEqual([
    7, 8, 9, 10, 11, 12, 13,
  ])
})

it('sums up each tray from its finished days', () => {
  expect(trayRecaps(base)).toEqual([
    { tray: 3, firstDay: dec(21), daysWorn: 1, daysOnGoal: 0, averageMinutes: null },
    { tray: 2, firstDay: dec(14), daysWorn: 7, daysOnGoal: 0, averageMinutes: null },
    { tray: 1, firstDay: dec(7), daysWorn: 7, daysOnGoal: 2, averageMinutes: 1280 },
  ])
})

it('leaves today out of a tray, and lists none on the first day', () => {
  expect(
    trayRecaps({
      ...base,
      now: dec(21, 10),
      treatment: { ...treatment, currentTray: 2, trayStartedAt: dec(14, 20) },
      trayChanges: base.trayChanges.slice(0, 2),
    })[0],
  ).toMatchObject({ tray: 2, daysWorn: 7 })
  expect(trayRecaps({ ...base, now: dec(7, 20) })).toEqual([])
})

it('counts down the time out left, and goes below zero', () => {
  const left = (breaks: CalendarInput['breaks']) => timeOutLeft({ ...base, breaks })
  expect(left([])).toBe(120)
  expect(left([out('x', dec(22, 8), dec(22, 8, 36))])).toBe(84)
  expect(left([out('x', dec(22, 10), null)])).toBe(60)
  expect(left([out('x', dec(22, 8), dec(22, 10, 12))])).toBe(-12)
})

it('counts overlapping entries once', () => {
  expect(
    timeOutLeft({
      ...base,
      breaks: [out('x', dec(22, 8), dec(22, 9)), out('y', dec(22, 8, 30), dec(22, 9))],
    }),
  ).toBe(60)
})

it('has no time out left to show on the first day', () => {
  expect(timeOutLeft({ ...base, now: dec(7, 20) })).toBeNull()
})

it('words the ratings from the goal', () => {
  expect(ratingLabels(22)).toEqual({ short: '<20h', close: '20-22h', goal: '>22h' })
  expect(ratingLabels(20.5)).toEqual({ short: '<18.5h', close: '18.5-20.5h', goal: '>20.5h' })
})

it('repeats the five tray colours', () => {
  expect([1, 2, 3, 4, 5, 6].map(trayColour)).toEqual([
    'lilac',
    'mint',
    'peach',
    'sky',
    'butter',
    'lilac',
  ])
})

it('keeps one tray for as long as it is worn', () => {
  const longer = {
    ...base,
    treatment: { ...treatment, currentTray: 2, trayStartedAt: dec(14, 20), extraDays: 7 },
    trayChanges: base.trayChanges.slice(0, 2),
  }
  expect(trayRecaps(longer)[0]).toMatchObject({ tray: 2, daysWorn: 8 })
})

it('counts days on goal out of the rated days only', () => {
  expect(goalCount(calendarMonth(base, dec(1)))).toEqual({ onGoal: 2, rated: 6 })
})

it('opens only days of the treatment so far', () => {
  expect(dayFromKey('2026-12-10', treatment, base.now)).toEqual(dec(10))
  expect(dayFromKey('2026-12-07', treatment, base.now)).toEqual(dec(7))
  for (const key of [undefined, '', 'nope', '2026-02-31', '2026-12-06', '2026-12-23']) {
    expect(dayFromKey(key, treatment, base.now)).toBeNull()
  }
})
