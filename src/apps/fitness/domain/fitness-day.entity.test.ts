import { describe, expect, it } from 'vitest'
import {
  dayLabel,
  fromDayAndTime,
  timeLabel,
  toDayKey,
  toTimeKey,
  weekLabel,
} from './fitness-day.entity'

describe('toDayKey', () => {
  it('uses local time and pads', () => {
    expect(toDayKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
  })
})

describe('dayLabel', () => {
  const now = new Date(2026, 11, 12, 18, 0)

  it('names today and yesterday', () => {
    expect(dayLabel(new Date(2026, 11, 12, 7), now)).toBe('Today')
    expect(dayLabel(new Date(2026, 11, 11, 7), now)).toBe('Yesterday')
  })

  it('gives a short date for older days', () => {
    expect(dayLabel(new Date(2026, 11, 7), now)).toBe('Mon 7 Dec')
  })
})

describe('timeLabel', () => {
  it('shows hours and minutes', () => {
    expect(timeLabel(new Date(2026, 11, 12, 19, 5))).toMatch(/7:05|19:05/)
  })
})

describe('time inputs', () => {
  it('writes and reads a local time', () => {
    const evening = new Date(2026, 11, 14, 19, 5)
    expect(toTimeKey(evening)).toBe('19:05')
    expect(fromDayAndTime('2026-12-14', '19:05')).toEqual(evening)
  })

  it('reads nothing from an empty or broken field', () => {
    expect(fromDayAndTime('', '19:05')).toBeNull()
    expect(fromDayAndTime('2026-12-14', '')).toBeNull()
    expect(fromDayAndTime('2026-13-40', '19:05')).toBeNull()
  })
})

describe('weekLabel', () => {
  it('names a week by its Monday and Sunday', () => {
    expect(weekLabel('2026-12-14')).toBe('14–20 Dec')
  })

  it('names both months when the week runs into the next one, over New Year too', () => {
    expect(weekLabel('2026-11-30')).toBe('30 Nov – 6 Dec')
    expect(weekLabel('2026-12-28')).toBe('28 Dec – 3 Jan')
  })
})
