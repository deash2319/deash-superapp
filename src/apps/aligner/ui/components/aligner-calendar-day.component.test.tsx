import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CalendarDay } from '../../domain/aligner-calendar.entity'
import { formatDay } from '../../domain/aligner-day.entity'
import { AlignerCalendarDay, bandEdges, dayLabel } from './aligner-calendar-day.component'

const date = new Date(2026, 11, 22)
const day = (overrides: Partial<CalendarDay>): CalendarDay => ({
  date,
  face: 'close',
  tray: 3,
  wornMinutes: 21 * 60 + 10,
  ...overrides,
})

const renderDay = (calendarDay: CalendarDay, href?: string) =>
  render(
    <AlignerCalendarDay
      day={calendarDay}
      goalHours={22}
      isBandStart={false}
      isBandEnd={false}
      href={href}
    />,
  ).container

describe('dayLabel', () => {
  const at = formatDay(date)

  it('says the tray, the time worn and the rating', () => {
    expect(dayLabel(day({}), 22)).toBe(`${at}, tray 3, 21h 10m, 20-22h`)
    expect(dayLabel(day({ face: 'goal', wornMinutes: 22 * 60 }), 22)).toBe(
      `${at}, tray 3, 22h 00m, >22h`,
    )
    expect(dayLabel(day({ face: 'short', wornMinutes: 19 * 60 }), 22)).toBe(
      `${at}, tray 3, 19h 00m, <20h`,
    )
  })

  it('says when nothing was logged', () => {
    expect(dayLabel(day({ face: 'unlogged' }), 22)).toBe(`${at}, tray 3, nothing logged`)
  })

  it('says the day treatment started', () => {
    expect(dayLabel(day({ face: 'partial', tray: 1 }), 22)).toBe(`${at}, tray 1, treatment started`)
  })

  it('says the time so far today', () => {
    expect(dayLabel(day({ face: 'today', wornMinutes: 10 * 60 + 28 }), 22)).toBe(
      `${at}, tray 3, 10h 28m so far`,
    )
  })

  it('says only the date outside the treatment', () => {
    expect(dayLabel(day({ face: 'outside', tray: null, wornMinutes: 0 }), 22)).toBe(at)
  })
})

describe('AlignerCalendarDay', () => {
  it.each(['goal', 'close', 'short', 'unlogged', 'partial', 'today'] as const)(
    'draws a %s day with its face and the date',
    (face) => {
      const container = renderDay(day({ face }))
      expect(container.querySelector(`[data-face="${face}"]`)).toBeInTheDocument()
      expect(container).toHaveTextContent('22')
    },
  )

  it('is a link only with an address', () => {
    renderDay(day({}), '/aligner?day=2026-12-22')
    expect(screen.getByRole('link', { name: dayLabel(day({}), 22) })).toHaveAttribute(
      'href',
      '/aligner?day=2026-12-22',
    )
  })

  it('is not a link without one', () => {
    renderDay(day({}))
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: dayLabel(day({}), 22) })).toBeInTheDocument()
  })

  it('takes the tray colour for days in the treatment', () => {
    renderDay(day({ tray: 6 }))
    expect(screen.getByRole('img')).toHaveAttribute('data-tray-colour', 'lilac')
  })

  it('has no tray colour or band outside the treatment', () => {
    renderDay(day({ face: 'outside', tray: null, wornMinutes: 0 }))
    expect(screen.getByRole('img')).not.toHaveAttribute('data-tray-colour')
    expect(screen.getByRole('img').className).not.toContain('tray-band')
  })

  it('rounds the band only where it starts and ends', () => {
    const { container } = render(
      <AlignerCalendarDay day={day({})} goalHours={22} isBandStart isBandEnd={false} />,
    )
    const cell = container.firstElementChild!
    expect(cell.className).toContain('rounded-l-full')
    expect(cell.className).not.toContain('rounded-r-full')
  })
})

describe('bandEdges', () => {
  it('starts and ends a band at the row ends and where the tray changes', () => {
    const row = [
      null,
      day({ face: 'outside', tray: null }),
      day({ tray: 1 }),
      day({ tray: 1 }),
      day({ tray: 2 }),
      day({ tray: 2, face: 'short' }),
      day({ tray: 2 }),
    ]
    expect(bandEdges(row)).toEqual([
      { isBandStart: false, isBandEnd: false },
      { isBandStart: false, isBandEnd: false },
      { isBandStart: true, isBandEnd: false },
      { isBandStart: false, isBandEnd: true },
      { isBandStart: true, isBandEnd: false },
      { isBandStart: false, isBandEnd: false },
      { isBandStart: false, isBandEnd: true },
    ])
  })
})
