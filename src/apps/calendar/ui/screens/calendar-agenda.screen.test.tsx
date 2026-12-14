import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createCalendarMocks, createEmptyCalendar } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarQuickAdd } from '../components/calendar-quick-add.component'
import { CalendarAgendaScreen } from './calendar-agenda.screen'

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)

const renderAgenda = (data = createCalendarMocks(now)) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarAgendaScreen />
      <CalendarQuickAdd />
    </CalendarTestStore>,
  )

describe('CalendarAgendaScreen', () => {
  it('lists only days that have something on', () => {
    renderAgenda()
    const tomorrow = screen.getByRole('region', { name: 'Tomorrow' })
    expect(within(tomorrow).getByText('dentist')).toBeInTheDocument()
    expect(within(tomorrow).getByText('pm')).toBeInTheDocument()
    // Today is a Monday, so the weekly gym is on it; Saturday the 15th has nothing.
    expect(
      within(screen.getByRole('region', { name: 'Today' })).getByText('gym'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Saturday, Aug 15' })).not.toBeInTheDocument()
  })

  it('says so when the calendar is empty', () => {
    renderAgenda(createEmptyCalendar())
    expect(screen.getByText(/Nothing on the calendar yet/)).toBeInTheDocument()
  })

  it('adds an event from the quick-add line', async () => {
    const user = userEvent.setup()
    renderAgenda()
    await user.type(screen.getByLabelText('Add or cancel an event'), 'picnic wednesday 11am for us')
    expect(screen.getByText(/picnic · Wed 11am · us/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add' }))
    const wednesday = screen.getByRole('region', { name: 'Wednesday, Aug 12' })
    expect(within(wednesday).getByText('picnic')).toBeInTheDocument()
    expect(screen.getByLabelText('Add or cancel an event')).toHaveValue('')
  })

  it('asks am or pm when the hour was a guess', async () => {
    const user = userEvent.setup()
    renderAgenda()
    await user.type(screen.getByLabelText('Add or cancel an event'), 'call mum thursday 9{Enter}')
    const sheet = await screen.findByRole('dialog', { name: 'Just to confirm' })
    await user.click(within(sheet).getByRole('radio', { name: 'am' }))
    await user.click(within(sheet).getByRole('button', { name: 'Add' }))
    const thursday = screen.getByRole('region', { name: 'Thursday, Aug 13' })
    expect(within(thursday).getByText('9am')).toBeInTheDocument()
  })

  it('removes events with "cancel"', async () => {
    const user = userEvent.setup()
    renderAgenda()
    await user.type(screen.getByLabelText('Add or cancel an event'), 'cancel dinner')
    expect(screen.getByText(/Will remove: dinner date/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(screen.queryByText('dinner date')).not.toBeInTheDocument()
  })
})
