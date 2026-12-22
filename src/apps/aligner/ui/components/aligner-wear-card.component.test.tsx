import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { CalendarInput } from '../../domain/aligner-calendar.entity'
import { AlignerWearCard, weekEndFrom } from './aligner-wear-card.component'

const dec = (day: number, hour = 0) => new Date(2026, 11, day, hour)
const input: CalendarInput = {
  treatment: {
    id: 't1',
    wearerId: 'w1',
    startedAt: dec(7, 9),
    trayStartedAt: dec(21, 20),
    totalTrays: 23,
    currentTray: 3,
    daysPerTray: 7,
    extraDays: 0,
    goalHours: 22,
  },
  trayChanges: [],
  breaks: [],
  now: dec(22, 11),
}

it('opens on the month', () => {
  render(<AlignerWearCard input={input} />)
  const card = screen.getByRole('region', { name: 'Wear time' })
  const show = within(card).getByRole('group', { name: 'Show' })
  expect(within(show).getByRole('button', { name: 'Month' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(within(show).getByRole('button', { name: 'Week' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  expect(within(card).getByText('December 2026')).toBeInTheDocument()
})

it('shows seven bars on Week', () => {
  render(<AlignerWearCard input={input} />)
  fireEvent.click(screen.getByRole('button', { name: 'Week' }))
  const card = screen.getByRole('region', { name: 'Wear time' })
  expect(card.querySelectorAll('li[aria-label]')).toHaveLength(7)
  expect(screen.getByRole('button', { name: 'Week' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByText('December 2026')).not.toBeInTheDocument()
})

it('opens on a picked tray: its week from its first day', () => {
  render(<AlignerWearCard input={input} focus={{ view: 'Week', day: dec(14) }} />)
  expect(screen.getByRole('button', { name: 'Week' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText(/ to /)).toBeInTheDocument()
})

it('stops a picked week at today', () => {
  expect(weekEndFrom(dec(20), dec(22, 11))).toEqual(dec(22))
  expect(weekEndFrom(dec(7), dec(22, 11))).toEqual(dec(13))
})
