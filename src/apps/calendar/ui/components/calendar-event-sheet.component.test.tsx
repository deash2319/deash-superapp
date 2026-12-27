import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarAgendaScreen } from '../screens/calendar-agenda.screen'

const now = new Date(2026, 7, 10, 12)

const renderAgenda = () =>
  render(
    <CalendarTestStore data={createCalendarMocks(now)} now={now}>
      <CalendarAgendaScreen />
    </CalendarTestStore>,
  )

describe('CalendarEventSheet', () => {
  it('shows an event and saves an edit', async () => {
    const user = userEvent.setup()
    renderAgenda()
    await user.click(screen.getByRole('button', { name: /^dinner date,/ }))
    const sheet = await screen.findByRole('dialog', { name: 'dinner date' })
    expect(within(sheet).getByText('Burnt Ends')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Edit' }))
    const title = within(screen.getByRole('dialog')).getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'anniversary dinner')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('dialog', { name: 'anniversary dinner' })).toBeInTheDocument()
  })

  it('saves a night that ends after midnight', async () => {
    renderAgenda()
    fireEvent.click(screen.getByRole('button', { name: /^dinner date,/ }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Edit' }))
    const sheet = within(screen.getByRole('dialog'))
    const type = (label: string, value: string) =>
      fireEvent.change(sheet.getByLabelText(label), { target: { value } })
    if (!sheet.queryByLabelText('Ends at')) fireEvent.click(sheet.getByLabelText(/Ends at a set/))
    type('Starts at', '22:00')
    type('Ends at', '23:30')
    expect(sheet.queryByText('Ends the next day.')).not.toBeInTheDocument()
    type('Ends at', '01:00')
    expect(sheet.getByText('Ends the next day.')).toBeInTheDocument()
    fireEvent.click(sheet.getByRole('button', { name: 'Save' }))
    expect(await within(screen.getByRole('dialog')).findByText(/10pm–1am/)).toBeInTheDocument()

    // Opened again, the end is still the next day.
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByText('Ends the next day.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await within(screen.getByRole('dialog')).findByText(/10pm–1am/)).toBeInTheDocument()
  })

  it('refuses a link that is not a web address', async () => {
    const user = userEvent.setup()
    renderAgenda()
    await user.click(screen.getByRole('button', { name: /^dinner date,/ }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Edit' }),
    )
    await user.type(within(screen.getByRole('dialog')).getByLabelText('Link'), 'burntends.com.sg')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Links start with http:// or https://.')
  })

  it('deletes one repeat and keeps the rest of the series', async () => {
    const user = userEvent.setup()
    renderAgenda()
    const nextMonday = screen.getByRole('region', { name: 'Monday, Aug 24' })
    await user.click(within(nextMonday).getByRole('button', { name: /^gym,/ }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete this one' }),
    )
    expect(screen.queryByRole('region', { name: 'Monday, Aug 24' })).not.toBeInTheDocument()
    expect(screen.getAllByText('gym').length).toBeGreaterThan(0)
  })
})
