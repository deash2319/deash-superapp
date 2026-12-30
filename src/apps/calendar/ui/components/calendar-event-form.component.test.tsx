import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { formFromEvent, type EventForm } from '../../domain/calendar-event-form.entity'
import { createCalendarMocks, MOCK_BADGES } from '../../server/calendar.container'
import { CalendarEventForm } from './calendar-event-form.component'

const event = createCalendarMocks(new Date(2026, 7, 10, 12)).events.find(
  ({ id }) => id === 'mock-dinner',
)
if (!event) throw new Error('The sample calendar has no dinner')

const Form = ({ isRepeat = false }: { isRepeat?: boolean }) => {
  const [form, setForm] = useState(() => formFromEvent(event))
  const set = <K extends keyof EventForm>(key: K, value: EventForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))
  return <CalendarEventForm form={form} badges={MOCK_BADGES} isRepeat={isRepeat} onChange={set} />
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
