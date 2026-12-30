import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarDayCard, CalendarDayPanel } from './calendar-day-card.component'

const now = new Date(2026, 7, 10, 12)
const { events, badges } = createCalendarMocks(now)

it('lists a day and opens an event from it', async () => {
  const user = userEvent.setup()
  const onOpen = vi.fn()
  const day = new Date(2026, 7, 12)
  render(
    <CalendarDayCard
      day={day}
      now={now}
      events={eventsOnDay(events, day)}
      badges={badges}
      isFree={false}
      onOpen={onOpen}
    />,
  )
  expect(screen.getByRole('region', { name: 'Wednesday, Aug 12' })).toBeInTheDocument()
  const dinner = screen.getByRole('button', { name: /^dinner date/ })
  await user.click(dinner)
  expect(onOpen).toHaveBeenCalledWith(
    { event: events.find((event) => event.id === 'mock-dinner'), day },
    dinner,
  )
})

it('says so when a day has nothing on', () => {
  const day = new Date(2026, 7, 13)
  render(
    <CalendarDayCard
      day={day}
      now={now}
      events={[]}
      badges={badges}
      isFree={false}
      onOpen={vi.fn()}
    />,
  )
  expect(screen.getByText('Nothing yet')).toBeInTheDocument()
})

it('closes on Escape, unless an event lies over it', async () => {
  const user = userEvent.setup()
  const onClose = vi.fn()
  const panel = (isCovered: boolean) => (
    <CalendarDayPanel
      day={new Date(2026, 7, 13)}
      now={now}
      events={[]}
      badges={badges}
      isFree={false}
      onOpen={vi.fn()}
      onClose={onClose}
      isCovered={isCovered}
    />
  )
  const { rerender } = render(panel(true))
  await user.keyboard('{Escape}')
  expect(onClose).not.toHaveBeenCalled()
  rerender(panel(false))
  await user.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledOnce()
})
