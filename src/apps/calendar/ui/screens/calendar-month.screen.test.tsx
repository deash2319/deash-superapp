import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarMonthScreen } from './calendar-month.screen'

const now = new Date(2026, 7, 10, 12)

const renderMonth = (day?: string, data = createCalendarMocks(now)) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarMonthScreen day={day} />
    </CalendarTestStore>,
  )

describe('CalendarMonthScreen', () => {
  it('shows the month and today selected', () => {
    renderMonth()
    expect(screen.getByRole('heading', { name: 'August 2026' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Today/, pressed: true })).toBeInTheDocument()
  })

  it('shows a tapped day below the grid', async () => {
    const user = userEvent.setup()
    renderMonth()
    await user.click(screen.getByRole('button', { name: 'Wednesday, Aug 12, 1 on' }))
    const day = screen.getByRole('region', { name: 'Wednesday, Aug 12' })
    expect(within(day).getByText('dinner date')).toBeInTheDocument()
  })

  it('counts and lists a night on the morning it still runs', async () => {
    const user = userEvent.setup()
    const data = createCalendarMocks(now)
    const events = data.events.map((event) =>
      event.id === 'mock-dinner' ? { ...event, endsAt: new Date(2026, 7, 13, 10) } : event,
    )
    renderMonth(undefined, { ...data, events })
    await user.click(screen.getByRole('button', { name: 'Thursday, Aug 13, 1 on' }))
    const day = screen.getByRole('region', { name: 'Thursday, Aug 13' })
    expect(within(day).getByText('until 10am')).toBeInTheDocument()
  })

  it('opens on the day in the address, in its own month', () => {
    renderMonth('2026-09-03')
    expect(screen.getByRole('heading', { name: 'September 2026' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Thursday, Sep 3' })).toBeInTheDocument()
  })

  it('opens on today when the address makes no sense', () => {
    renderMonth('2026-02-31')
    expect(screen.getByRole('heading', { name: 'August 2026' })).toBeInTheDocument()
  })

  it('moves between months', async () => {
    const user = userEvent.setup()
    renderMonth()
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(screen.getByRole('heading', { name: 'September 2026' })).toBeInTheDocument()
  })
})
