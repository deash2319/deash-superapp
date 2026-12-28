import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { CalendarInput } from '../../domain/aligner-calendar.entity'
import { AlignerWeekStrip } from './aligner-week-strip.component'

const dec = (day: number, hour = 0) => new Date(2026, 11, day, hour)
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
  breaks: [{ id: 'a', treatmentId: 't1', startedAt: dec(23, 12), endedAt: dec(23, 14) }],
  now: dec(24, 11),
}

it('shows Monday to Sunday of this week as one link to the month', () => {
  render(<AlignerWeekStrip input={input} />)
  const link = screen.getByRole('link')
  expect(link).toHaveAttribute('href', '/aligner/progress')
  expect(within(link).getAllByRole('img')).toHaveLength(7)
})

it('counts the days on goal this week', () => {
  render(<AlignerWeekStrip input={input} />)
  // Monday and Tuesday have nothing logged, Wednesday has 22 hours, Thursday is today.
  expect(screen.getByRole('link')).toHaveAccessibleName(
    'This week: 1 of 1 days on goal. Open the month',
  )
})

it('says only the way to the month when no day is rated yet', () => {
  render(<AlignerWeekStrip input={{ ...input, now: dec(21, 11) }} />)
  expect(screen.getByRole('link')).toHaveAccessibleName('This week. Open the month')
})

it('draws the days still to come with no tray', () => {
  const { container } = render(<AlignerWeekStrip input={input} />)
  expect(container.querySelectorAll('[data-face="outside"]')).toHaveLength(3)
  expect(container.querySelectorAll('[data-tray-colour="peach"]')).toHaveLength(4)
})

it('shows the week of the day on screen, not always this week', () => {
  const { container } = render(<AlignerWeekStrip input={input} day={dec(16, 12)} />)
  // 14 to 20 Dec: all of tray 2, so every face has its colour and none is still to come.
  expect(container.querySelectorAll('[data-face="outside"]')).toHaveLength(0)
  expect(screen.getByRole('link').getAttribute('aria-label')).toMatch(/^Week of /)
})

it('still says this week for another day of this week', () => {
  render(<AlignerWeekStrip input={input} day={dec(22, 12)} />)
  expect(screen.getByRole('link').getAttribute('aria-label')).toMatch(/^This week/)
})
