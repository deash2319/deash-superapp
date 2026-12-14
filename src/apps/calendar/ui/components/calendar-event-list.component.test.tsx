import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { eventsOnDay } from '../../domain/calendar-event.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarEventList } from './calendar-event-list.component'

vi.mock('@/lib/ui/toast', () => ({ toast: vi.fn() }))

const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)

const renderList = (day: Date, emptyText?: string) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarEventList events={eventsOnDay(data.events, day)} emptyText={emptyText} />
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

  it('opens the event sheet when an event is tapped', async () => {
    const user = userEvent.setup()
    renderList(new Date(2026, 7, 12))
    await user.click(screen.getByRole('button', { name: /^dinner date,/ }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Burnt Ends')
  })
})
