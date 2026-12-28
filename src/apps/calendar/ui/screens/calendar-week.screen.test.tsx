import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createCalendarMocks, createEmptyCalendar } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarWeekScreen } from './calendar-week.screen'

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)

const renderWeek = (data = createCalendarMocks(now)) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarWeekScreen />
    </CalendarTestStore>,
  )

describe('CalendarWeekScreen', () => {
  it('shows the next seven days starting today', () => {
    renderWeek()
    const days = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(days).toHaveLength(7)
    expect(days[0]).toHaveTextContent(/^Mon10/)
    expect(days[6]).toHaveTextContent(/^Sun16/)
  })

  it('puts each event on its day as a chip, and says when a day is free', () => {
    renderWeek()
    const days = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(within(days[2] as HTMLElement).getByRole('button')).toHaveTextContent(
      '7pm–9pm · dinner date',
    )
    expect(days[5]).toHaveTextContent('Nothing on')
  })

  it('marks a repeat with ↻', () => {
    renderWeek()
    expect(screen.getByRole('button', { name: /gym ↻$/ })).toBeInTheDocument()
  })

  it('opens the event sheet from a chip', async () => {
    const user = userEvent.setup()
    renderWeek()
    await user.click(screen.getByRole('button', { name: /dinner date/ }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Burnt Ends')
  })

  it('shows seven free days on an empty calendar', () => {
    renderWeek(createEmptyCalendar())
    expect(screen.getAllByText('Nothing on')).toHaveLength(7)
  })
})
