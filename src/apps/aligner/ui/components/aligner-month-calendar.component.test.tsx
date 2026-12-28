import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { CalendarInput } from '../../domain/aligner-calendar.entity'
import { formatDay } from '../../domain/aligner-day.entity'
import { AlignerMonthCalendar } from './aligner-month-calendar.component'

// The domain test's data: treatment from 7 December, now 22 December 2026.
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

const renderMonth = (overrides: Partial<CalendarInput> = {}) =>
  render(<AlignerMonthCalendar input={{ ...input, ...overrides }} />).container

const dayLink = (day: number) =>
  screen.getByRole('link', { name: (name) => name.startsWith(formatDay(dec(day))) })

it('opens on this month and counts its days on goal', () => {
  renderMonth()
  expect(screen.getByText('December 2026')).toBeInTheDocument()
  expect(screen.getByText('2 of 6 days on goal')).toBeInTheDocument()
})

it('starts on Monday', () => {
  const container = renderMonth()
  const firstRow = container.querySelector('[data-blank]')!.parentElement!
  expect(firstRow.querySelectorAll(':scope > [data-blank]')).toHaveLength(1)
  expect(firstRow.children[1]).toHaveAccessibleName(formatDay(dec(1)))
})

it('stops at the month treatment started and at this month', () => {
  renderMonth()
  expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled()
})

it('moves back to an earlier month of the treatment', () => {
  renderMonth({ treatment: { ...treatment, startedAt: new Date(2026, 10, 20, 9) } })
  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
  expect(screen.getByText('November 2026')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Next month' })).toBeEnabled()
})

it('links each day of the treatment, not the days outside it', () => {
  renderMonth()
  expect(screen.getAllByRole('link')).toHaveLength(16)
  expect(dayLink(10)).toHaveAttribute('href', '/aligner?day=2026-12-10')
  expect(dayLink(22)).toHaveAttribute('href', '/aligner')
  expect(screen.getByRole('img', { name: formatDay(dec(6)) })).toBeInTheDocument()
})

it('keeps the band behind a grey day', () => {
  renderMonth()
  const grey = dayLink(11)
  expect(grey).toHaveAttribute('data-tray-colour', 'lilac')
  expect(grey.querySelector('[data-face]')).toHaveAttribute('data-face', 'short')
})

it('colours the legend like the tray in use', () => {
  const container = renderMonth()
  expect(container.querySelector('ul[aria-label="Key"]')).toHaveAttribute(
    'data-tray-colour',
    'peach',
  )
  const later = renderMonth({ treatment: { ...treatment, currentTray: 4 } })
  expect(later.querySelector('ul[aria-label="Key"]')).toHaveAttribute('data-tray-colour', 'sky')
})

it('words the legend from the goal', () => {
  renderMonth({ treatment: { ...treatment, goalHours: 20 } })
  const key = screen.getByRole('list', { name: 'Key' })
  expect(
    within(key)
      .getAllByRole('listitem')
      .map((item) => item.textContent),
  ).toEqual(['>20h', '18-20h', '<18h'])
})

it('says when no day has finished yet', () => {
  renderMonth({ now: dec(7, 20) })
  expect(screen.getByText('No finished days yet')).toBeInTheDocument()
})

it('opens on the month it is given, kept within the treatment', () => {
  const { unmount } = render(<AlignerMonthCalendar input={input} initialMonth={dec(10)} />)
  expect(screen.getByText('December 2026')).toBeInTheDocument()
  unmount()
  // Before the treatment started: the first month instead.
  render(<AlignerMonthCalendar input={input} initialMonth={new Date(2026, 9, 3)} />)
  expect(screen.getByText('December 2026')).toBeInTheDocument()
})
