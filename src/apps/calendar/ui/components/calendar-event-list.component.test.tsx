import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarEventList } from './calendar-event-list.component'

const onOpen = vi.fn()
const onDelete = vi.fn()

beforeEach(() => vi.clearAllMocks())

const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)

/** A weekly night shift from 10pm to 10am, first on Tuesday 11 August. */
const shift = {
  id: 'shift',
  title: 'night shift',
  badgeId: 'badge-us',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 7, 11, 22),
  endsAt: new Date(2026, 7, 12, 10),
  recurrence: 'weekly',
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: null,
  createdAt: new Date(2026, 7, 1),
} satisfies CalendarEvent

const renderList = (day: Date, emptyText?: string, events = data.events) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarEventList
        day={day}
        events={eventsOnDay(events, day)}
        emptyText={emptyText}
        onOpen={onOpen}
        onDelete={onDelete}
      />
    </CalendarTestStore>,
  )

describe('CalendarEventList', () => {
  it('shows the empty text on a day with nothing on', () => {
    renderList(new Date(2026, 7, 15), 'Nothing yet')
    expect(screen.getByText('Nothing yet')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('lists the day’s events with their badge', () => {
    renderList(new Date(2026, 7, 12))
    expect(screen.getByRole('button', { name: /^dinner date, .*for us/ })).toBeInTheDocument()
  })

  it('shows a night still running in the morning, and gives the night it started when tapped', async () => {
    const user = userEvent.setup()
    renderList(new Date(2026, 7, 19), undefined, [shift])
    await user.click(screen.getByRole('button', { name: /^night shift, until 10am,/ }))
    const tapped = {
      event: expect.objectContaining({ id: 'shift' }),
      day: new Date(2026, 7, 18),
    }
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(tapped)
    await user.click(screen.getByRole('button', { name: 'Delete night shift' }))
    expect(onDelete).toHaveBeenCalledExactlyOnceWith(tapped)
  })

  it('lists two nights of one repeat that meet on a day', () => {
    const daily = { ...shift, recurrence: 'daily' as const }
    renderList(new Date(2026, 7, 19), undefined, [daily])
    const rows = screen.getAllByRole('button', { name: /^night shift,/ })
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('until 10am'),
      expect.stringContaining('10pm–10am'),
    ])
  })

  it('says which event was tapped, or its ✕, and on which day', async () => {
    const user = userEvent.setup()
    const day = new Date(2026, 7, 24)
    renderList(day)
    await user.click(screen.getByRole('button', { name: /^gym,/ }))
    expect(onOpen).toHaveBeenCalledExactlyOnceWith({
      event: expect.objectContaining({ id: 'mock-gym' }),
      day,
    })
    await user.click(screen.getByRole('button', { name: 'Delete gym' }))
    expect(onDelete).toHaveBeenCalledExactlyOnceWith({
      event: expect.objectContaining({ id: 'mock-gym' }),
      day,
    })
  })
})
