import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarNewEventsSheet } from './calendar-new-events-sheet.component'

const now = new Date(2026, 7, 10, 12)

const SeenIds = () => {
  const { data } = useCalendarStore()
  return <output aria-label="seen">{data.seenEventIds.join(',')}</output>
}

const renderSheet = (data = createCalendarMocks(now)) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarNewEventsSheet />
      <SeenIds />
    </CalendarTestStore>,
  )

describe('CalendarNewEventsSheet', () => {
  it('lists what the other person added that has not been seen', () => {
    renderSheet()
    const sheet = screen.getByRole('dialog', { name: 'New since you were last here' })
    expect(sheet).toHaveTextContent('2 things were added while you were away.')
    expect(within(sheet).getByText('team offsite')).toBeInTheDocument()
    expect(within(sheet).getByText("mum's birthday")).toBeInTheDocument()
    expect(within(sheet).queryByText('gym')).not.toBeInTheDocument()
  })

  it('marks them seen on Acknowledge all and closes', async () => {
    const user = userEvent.setup()
    renderSheet()
    await user.click(screen.getByRole('button', { name: 'Acknowledge all' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByLabelText('seen')).toHaveTextContent('mock-gym,mock-offsite,mock-birthday')
  })

  it('stays closed when nothing is new', () => {
    const data = createCalendarMocks(now)
    renderSheet({ ...data, seenEventIds: data.events.map((event) => event.id) })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
