import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { MOCK_BADGES } from '../../server/calendar.container'
import { CalendarEventRow } from './calendar-event-row.component'

const base: CalendarEvent = {
  id: 'e1',
  title: 'dinner',
  badgeId: 'badge-us',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 7, 12, 19),
  endsAt: new Date(2026, 7, 12, 21),
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: null,
  createdAt: new Date(2026, 7, 1),
}
const us = MOCK_BADGES[2]

const renderRow = (event: CalendarEvent, time = '7pm–9pm') => {
  const onOpen = vi.fn()
  const onDelete = vi.fn()
  render(
    <ul>
      <CalendarEventRow event={event} time={time} badge={us} onOpen={onOpen} onDelete={onDelete} />
    </ul>,
  )
  return { onOpen, onDelete }
}

describe('CalendarEventRow', () => {
  it('reads out the title, time and who it is for', () => {
    renderRow(base)
    expect(screen.getByRole('button', { name: 'dinner, 7pm–9pm, for us' })).toBeInTheDocument()
  })

  it('shows the time as the day lists it', () => {
    renderRow(base, 'until 10am')
    expect(screen.getByRole('button', { name: 'dinner, until 10am, for us' })).toBeInTheDocument()
    expect(screen.getByText('until 10am')).toBeInTheDocument()
  })

  it('mentions the repeat when there is one', () => {
    renderRow({ ...base, recurrence: 'weekly' })
    expect(screen.getByRole('button', { name: /^dinner, .*Repeats weekly/ })).toBeInTheDocument()
  })

  it('shows a kiv event in italics, as the old app did', () => {
    renderRow({ ...base, title: 'pottery kiv' })
    expect(screen.getByText('pottery kiv')).toHaveClass('italic')
  })

  it('opens on tap and deletes on ✕, separately', async () => {
    const user = userEvent.setup()
    const { onOpen, onDelete } = renderRow(base)

    await user.click(screen.getByRole('button', { name: /^dinner,/ }))
    expect(onOpen).toHaveBeenCalledOnce()
    expect(onDelete).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Delete dinner' }))
    expect(onDelete).toHaveBeenCalledOnce()
  })
})
