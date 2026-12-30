import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { draftOf, type EventDraft } from '../../domain/calendar-event.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarClashHint } from './calendar-clash-hint.component'

const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)
const dinner = data.events.find(({ id }) => id === 'mock-dinner')
if (!dinner) throw new Error('The sample calendar has no dinner')

const hint = (draft: EventDraft | null, editing?: typeof dinner) => {
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarClashHint draft={draft} editing={editing} />
    </CalendarTestStore>,
  )
  return screen.getByRole('status')
}

it('names what is on at the time of a plan', () => {
  expect(hint({ ...draftOf(dinner), title: 'film' })).toHaveTextContent(
    'You have dinner date at 7pm',
  )
})

it('says nothing about the event itself, a free time or a line that has no plan in it yet', () => {
  expect(hint(draftOf(dinner), dinner)).toBeEmptyDOMElement()
})

it('says nothing without a plan', () => {
  expect(hint(null)).toBeEmptyDOMElement()
})
