import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { formFromEvent, type EventForm } from '../../domain/calendar-event-form.entity'
import { createCalendarMocks, MOCK_BADGES } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarEventForm } from './calendar-event-form.component'

const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)
const event = data.events.find(({ id }) => id === 'mock-dinner')
if (!event) throw new Error('The sample calendar has no dinner')

const Form = ({ isRepeat = false }: { isRepeat?: boolean }) => {
  const [form, setForm] = useState(() => formFromEvent(event))
  const set = <K extends keyof EventForm>(key: K, value: EventForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))
  return (
    <CalendarTestStore data={data} now={now}>
      <CalendarEventForm
        form={form}
        badges={MOCK_BADGES}
        event={{ ...event, recurrence: isRepeat ? 'weekly' : null }}
        onChange={set}
      />
    </CalendarTestStore>
  )
}

it('shows every detail of the event, ready to change', () => {
  render(<Form />)
  expect(screen.getByLabelText('Title')).toHaveValue('dinner date')
  expect(screen.getByLabelText('Who')).toHaveValue('badge-us')
  expect(screen.getByLabelText('Starts at')).toHaveValue('19:00')
  expect(screen.getByLabelText('Location')).toHaveValue('Burnt Ends')
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'late dinner' } })
  expect(screen.getByLabelText('Title')).toHaveValue('late dinner')
})

it('asks for days, half days or times, whichever was picked', () => {
  render(<Form />)
  fireEvent.click(screen.getByRole('radio', { name: 'All day' }))
  expect(screen.getByLabelText('Last day')).toBeInTheDocument()
  expect(screen.queryByLabelText('Starts at')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: 'am / pm' }))
  expect(screen.getByLabelText('Morning or afternoon')).toBeInTheDocument()
})

it('asks when a repeat ends, and says an edit is for the whole series', () => {
  render(<Form isRepeat />)
  expect(screen.queryByLabelText('Ends on')).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Repeats'), { target: { value: 'weekly' } })
  expect(screen.getByLabelText('Ends on')).toBeInTheDocument()
  expect(screen.getByText('Changes here apply to every repeat of this event.')).toBeInTheDocument()
})

it('says what is on at that time, without counting the event itself', () => {
  render(<Form />)
  const said = () => screen.getByRole('status')
  expect(said()).toBeEmptyDOMElement()
  // This one is for both, so a weekly gym of one of them counts.
  fireEvent.change(screen.getByLabelText('Day'), { target: { value: '2026-08-24' } })
  fireEvent.change(screen.getByLabelText('Starts at'), { target: { value: '07:30' } })
  fireEvent.change(screen.getByLabelText('Ends at'), { target: { value: '09:00' } })
  expect(said()).toHaveTextContent('ash has gym at 7am')
  fireEvent.click(screen.getByRole('radio', { name: 'All day' }))
  expect(said()).toBeEmptyDOMElement()
})
