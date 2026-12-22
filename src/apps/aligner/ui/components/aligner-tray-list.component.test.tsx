import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarInput } from '../../domain/aligner-calendar.entity'
import { AlignerTrayList, formatDailyAverage, recapParts } from './aligner-tray-list.component'

const dec = (day: number, hour = 0, minute = 0) => new Date(2026, 11, day, hour, minute)
const out = (id: string, startedAt: Date, endedAt: Date) => ({
  id,
  treatmentId: 't1',
  startedAt,
  endedAt,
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
const input: CalendarInput = {
  treatment,
  trayChanges: [
    { id: 'c1', treatmentId: 't1', tray: 1, startedAt: dec(7, 9) },
    { id: 'c2', treatmentId: 't1', tray: 2, startedAt: dec(14, 20) },
    { id: 'c3', treatmentId: 't1', tray: 3, startedAt: dec(21, 20) },
  ],
  breaks: [
    out('a', dec(8, 12), dec(8, 14)),
    out('b', dec(9, 12), dec(9, 14, 1)),
    out('c', dec(10, 12), dec(10, 16)),
    out('d', dec(11, 12), dec(11, 16, 1)),
    out('e', dec(12, 23), dec(13, 3)),
  ],
  now: dec(22, 11),
}

const rows = () =>
  within(screen.getByRole('region', { name: 'Your trays' })).getAllByRole('listitem')

describe('recapParts', () => {
  it('words the days, the days on goal and the average', () => {
    expect(recapParts({ tray: 1, daysWorn: 7, daysOnGoal: 2, averageMinutes: 1280 })).toEqual({
      days: '7 days · 2 on goal',
      average: '21.3h a day',
    })
    expect(formatDailyAverage(1284)).toBe('21.4h a day')
  })

  it('leaves the average out when nothing was logged', () => {
    expect(recapParts({ tray: 2, daysWorn: 1, daysOnGoal: 0, averageMinutes: null })).toEqual({
      days: '1 day',
      average: 'Nothing logged',
    })
  })
})

describe('AlignerTrayList', () => {
  it('puts the tray in use first, then each earlier tray newest first', () => {
    render(<AlignerTrayList input={input} onChangeTotal={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Your trays' })).toBeInTheDocument()
    const [now, second, first] = rows()
    expect(now).toHaveTextContent('Tray 3Day 2 of 7In now')
    expect(second).toHaveTextContent('Tray 27 daysNothing logged')
    expect(first).toHaveTextContent('Tray 17 days · 2 on goal21.3h a day')
    expect(rows()).toHaveLength(3)
  })

  it('gives each tray its colour', () => {
    const { container } = render(<AlignerTrayList input={input} />)
    expect(
      [...container.querySelectorAll('li [data-tray-colour]')].map((dot) =>
        dot.getAttribute('data-tray-colour'),
      ),
    ).toEqual(['peach', 'mint', 'lilac'])
  })

  it('keeps the total trays at the bottom, with its buttons', () => {
    const onChangeTotal = vi.fn()
    render(<AlignerTrayList input={input} onChangeTotal={onChangeTotal} />)
    expect(screen.getByRole('heading', { name: 'Total trays' })).toBeInTheDocument()
    screen.getByRole('button', { name: 'One tray more' }).click()
    expect(onChangeTotal).toHaveBeenCalledWith(1)
  })

  it('has no buttons when viewing', () => {
    render(<AlignerTrayList input={input} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('opening a tray in the calendar', () => {
  it('asks week or month, and gives back the tray and its first day', () => {
    const onView = vi.fn()
    render(<AlignerTrayList input={input} onView={onView} />)
    fireEvent.click(screen.getByRole('button', { name: /Tray 2/ }))
    const sheet = screen.getByRole('dialog', { name: 'Tray 2' })
    fireEvent.click(within(sheet).getByRole('button', { name: 'View month' }))
    expect(onView).toHaveBeenCalledWith({ view: 'Month', day: dec(14) })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens the tray in use from its first finished day', () => {
    const onView = vi.fn()
    render(<AlignerTrayList input={input} onView={onView} />)
    fireEvent.click(screen.getByRole('button', { name: /Tray 3/ }))
    fireEvent.click(screen.getByRole('button', { name: 'View week' }))
    expect(onView).toHaveBeenCalledWith({ view: 'Week', day: dec(21) })
  })
})
