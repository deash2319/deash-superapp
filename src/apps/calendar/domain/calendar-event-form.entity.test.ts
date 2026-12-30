import { describe, expect, it } from 'vitest'
import {
  draftFromForm,
  endsNextDay,
  formFromEvent,
  isFormChanged,
} from './calendar-event-form.entity'
import { draftOf, type CalendarEvent } from './calendar-event.entity'

const event = (over: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'e1',
  title: 'dinner',
  badgeId: 'b1',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 7, 14, 19),
  endsAt: new Date(2026, 7, 14, 21),
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: 'u1',
  createdAt: new Date(2026, 7, 1),
  ...over,
})

describe('formFromEvent and draftFromForm', () => {
  it.each([
    ['a timed event', event()],
    ['no end time', event({ endsAt: null })],
    ['a night past midnight', event({ endsAt: new Date(2026, 7, 15, 1) })],
    ['more than a day', event({ endsAt: new Date(2026, 7, 16, 23) })],
    ['am or pm', event({ startsAt: new Date(2026, 7, 14), endsAt: null, dayPeriod: 'pm' })],
    [
      'several whole days',
      event({ isAllDay: true, startsAt: new Date(2026, 7, 14), endsAt: new Date(2026, 7, 16) }),
    ],
    [
      'a repeat that ends',
      event({ recurrence: 'weekly', recursUntil: new Date(2026, 11, 31), notes: 'bring wine' }),
    ],
  ])('gives back the same event untouched: %s', (_, stored) => {
    expect(draftFromForm(formFromEvent(stored))).toEqual({ success: true, data: draftOf(stored) })
  })

  it('puts an end time before the start on the next day', () => {
    const form = { ...formFromEvent(event()), startTime: '22:00', endTime: '01:00' }
    expect(endsNextDay(form)).toBe(true)
    expect(draftFromForm(form).data?.endsAt).toEqual(new Date(2026, 7, 15, 1))
  })

  it('refuses a link that is not a web address', () => {
    expect(draftFromForm({ ...formFromEvent(event()), link: 'example.com' }).success).toBe(false)
  })
})

describe('isFormChanged', () => {
  const start = formFromEvent(event())

  it('is false for a form nobody typed in, and after typing something back', () => {
    expect(isFormChanged(start, formFromEvent(event()))).toBe(false)
    expect(isFormChanged(start, { ...start, title: 'dinner' })).toBe(false)
  })

  it('is true once anything differs', () => {
    expect(isFormChanged(start, { ...start, title: 'dinner!' })).toBe(true)
    expect(isFormChanged(start, { ...start, hasEndTime: false })).toBe(true)
  })
})
