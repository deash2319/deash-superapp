import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { CalendarInput } from '../../domain/aligner-calendar.entity'
import { AlignerStartTraySheet } from './aligner-start-tray-sheet.component'

const dec = (day: number, hour = 0, minute = 0) => new Date(2026, 11, day, hour, minute)
const out = (id: string, startedAt: Date, endedAt: Date) => ({
  id,
  treatmentId: 't1',
  startedAt,
  endedAt,
})
// Tray 1 from 7 December, finishing on the 14th.
const input: CalendarInput = {
  treatment: {
    id: 't1',
    wearerId: 'w1',
    startedAt: dec(7, 9),
    trayStartedAt: dec(7, 9),
    totalTrays: 23,
    currentTray: 1,
    daysPerTray: 7,
    extraDays: 0,
    goalHours: 22,
  },
  trayChanges: [{ id: 'c1', treatmentId: 't1', tray: 1, startedAt: dec(7, 9) }],
  breaks: [
    out('a', dec(8, 12), dec(8, 14)),
    out('b', dec(9, 12), dec(9, 14, 1)),
    out('c', dec(10, 12), dec(10, 16)),
    out('d', dec(11, 12), dec(11, 16, 1)),
    out('e', dec(12, 23), dec(13, 3)),
  ],
  now: dec(14, 10),
}

const renderSheet = (overrides: Partial<CalendarInput> = {}) => {
  const onClose = vi.fn()
  const onStart = vi.fn()
  render(
    <AlignerStartTraySheet
      input={{ ...input, ...overrides }}
      isOpen
      onClose={onClose}
      onStart={onStart}
    />,
  )
  return { onClose, onStart }
}

it('shows how the tray being finished went', () => {
  renderSheet()
  expect(screen.getByRole('dialog', { name: 'Start tray 2?' })).toHaveTextContent(
    'Tray 1: 7 days · 2 on goal · 21.3h a day',
  )
})

it('starts the next tray once', () => {
  const { onStart, onClose } = renderSheet()
  fireEvent.click(screen.getByRole('button', { name: 'Start tray 2' }))
  expect(onStart).toHaveBeenCalledTimes(1)
  expect(onClose).not.toHaveBeenCalled()
})

it('cancels without starting', () => {
  const { onStart, onClose } = renderSheet()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onClose).toHaveBeenCalled()
  expect(onStart).not.toHaveBeenCalled()
})

it('has no recap line for a tray put in today', () => {
  // Still the evening tray 1 went in: it has no finished day yet.
  renderSheet({ now: dec(7, 20) })
  expect(screen.getByRole('dialog', { name: 'Start tray 2?' })).not.toHaveTextContent('Tray 1:')
})
