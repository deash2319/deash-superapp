import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { eventsOnDay } from '../../domain/calendar-event.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarEventList } from './calendar-event-list.component'

const onOpen = vi.fn()
const onDelete = vi.fn()

beforeEach(() => vi.clearAllMocks())

const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)

const renderList = (day: Date, emptyText?: string) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarEventList
        day={day}
        events={eventsOnDay(data.events, day)}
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
