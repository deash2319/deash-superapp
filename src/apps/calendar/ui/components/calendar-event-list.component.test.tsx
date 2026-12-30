import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { eventsOnDay } from '../../domain/calendar-event.entity'
import { toast } from '@/lib/ui/toast'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarEventList } from './calendar-event-list.component'

vi.mock('@/lib/ui/toast', () => ({ toast: vi.fn() }))

beforeEach(() => vi.mocked(toast).mockClear())

const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)

const renderList = (day: Date, emptyText?: string) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarEventList day={day} events={eventsOnDay(data.events, day)} emptyText={emptyText} />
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

  it('deletes a one-off in one tap, with Undo', async () => {
    const user = userEvent.setup()
    renderList(new Date(2026, 7, 12))
    await user.click(screen.getByRole('button', { name: 'Delete dinner date' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Deleted dinner date', expect.anything())
  })

  it('asks which ones to delete when the event repeats, naming this day', async () => {
    const user = userEvent.setup()
    renderList(new Date(2026, 7, 24))
    await user.click(screen.getByRole('button', { name: 'Delete gym' }))
    expect(toast).not.toHaveBeenCalled()
    const sheet = within(await screen.findByRole('dialog', { name: 'Delete gym?' }))
    await user.click(sheet.getByRole('button', { name: 'Just this one (Mon, Aug 24)' }))
    expect(toast).toHaveBeenCalledWith('Removed gym on Aug 24', expect.anything())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
