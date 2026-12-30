import { describe, expect, it } from 'vitest'
import type { Badge } from './calendar-badge.entity'
import { addDays } from './calendar-day.entity'
import type { CalendarEvent } from './calendar-event.entity'
import {
  AI_MAX_EVENTS,
  buildQuickTextRequest,
  intentProposalSchema,
  quickTextRequestSchema,
  resolveProposal,
  toAiEvent,
  type IntentProposal,
} from './calendar-intent.entity'

// Monday 10 August 2026, 12:05.
const now = new Date(2026, 7, 10, 12, 5)
const badges: Badge[] = [
  { id: 'ash', memberId: 'u-ash', name: 'ash', colour: '#1f8a70', position: 0 },
  { id: 'deon', memberId: 'u-deon', name: 'deon', colour: '#5b5fef', position: 1 },
  { id: 'us', memberId: null, name: 'us', colour: '#c9a036', position: 2 },
]

const event = (fields: Partial<CalendarEvent> & Pick<CalendarEvent, 'id' | 'startsAt'>) => ({
  title: fields.id,
  badgeId: 'us',
  isAllDay: false,
  dayPeriod: null,
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: null,
  createdAt: now,
  ...fields,
})

const dinner = event({
  id: 'dinner',
  title: 'dinner date',
  startsAt: new Date(2026, 7, 14, 19),
  endsAt: new Date(2026, 7, 14, 21),
  location: 'Burnt Ends',
  notes: 'booked under deon',
  link: 'https://example.com/booking',
})
const gym = event({
  id: 'gym',
  title: 'gym',
  badgeId: 'ash',
  startsAt: new Date(2026, 7, 3, 7),
  endsAt: new Date(2026, 7, 3, 8),
  recurrence: 'weekly',
})
const holiday = event({
  id: 'holiday',
  title: 'beach holiday',
  isAllDay: true,
  startsAt: new Date(2026, 7, 20),
  endsAt: new Date(2026, 7, 25),
})
const dentist = event({
  id: 'dentist',
  title: 'dentist',
  badgeId: 'deon',
  startsAt: new Date(2026, 7, 11),
  dayPeriod: 'pm',
})
const farAway = event({ id: 'far', startsAt: new Date(2026, 11, 1, 9) })
const lastMonth = event({ id: 'old', startsAt: new Date(2026, 6, 1, 9) })
const events = [dinner, gym, holiday, dentist, farAway, lastMonth]

const proposal = (fields: Partial<IntentProposal>): IntentProposal => ({
  kind: 'add',
  eventId: '',
  deleteScope: 'series',
  occurrenceDate: '',
  title: '',
  badgeName: '',
  date: '',
  endDate: '',
  startTime: '',
  endTime: '',
  isAllDay: false,
  dayPeriod: 'none',
  recurrence: 'none',
  matchingEventIds: [],
  message: '',
  ...fields,
})

const resolve = (fields: Partial<IntentProposal>) =>
  resolveProposal(proposal(fields), { events, badges, selectedBadgeId: 'deon' })

describe('toAiEvent', () => {
  it('sends the title, who and when, and never the location, notes or link', () => {
    const sent = toAiEvent(dinner, badges)
    expect(sent).toEqual({
      id: 'dinner',
      title: 'dinner date',
      who: 'us',
      date: '2026-08-14',
      endDate: null,
      time: '19:00',
      endTime: '21:00',
      allDay: false,
      dayPeriod: null,
      repeats: null,
    })
    expect(JSON.stringify(sent)).not.toMatch(/Burnt|booked|example/)
  })

  it('writes all-day and half-day events without clock times', () => {
    expect(toAiEvent(holiday, badges)).toMatchObject({
      allDay: true,
      endDate: '2026-08-25',
      time: null,
    })
    expect(toAiEvent(dentist, badges)).toMatchObject({ dayPeriod: 'pm', time: null })
    expect(toAiEvent(gym, badges)).toMatchObject({ repeats: 'weekly', who: 'ash' })
  })
})

describe('buildQuickTextRequest', () => {
  const request = buildQuickTextRequest('  move dinner to sat  ', {
    now,
    events,
    badges,
    selectedBadgeId: 'deon',
  })

  it('sends the line, today and the badge names', () => {
    expect(request).toMatchObject({
      text: 'move dinner to sat',
      today: '2026-08-10',
      weekday: 'Monday',
      time: '12:05',
      badges: ['ash', 'deon', 'us'],
      selectedBadge: 'deon',
    })
    expect(quickTextRequestSchema.safeParse(request).success).toBe(true)
  })

  it('sends only events from yesterday to 60 days ahead, repeats included', () => {
    expect(request.events.map((item) => item.id)).toEqual(['dinner', 'gym', 'holiday', 'dentist'])
  })

  it('caps how many events go with one line', () => {
    const many = Array.from({ length: AI_MAX_EVENTS + 20 }, (_, index) =>
      event({ id: `e${index}`, startsAt: addDays(now, 1) }),
    )
    const big = buildQuickTextRequest('what is on', {
      now,
      events: many,
      badges,
      selectedBadgeId: 'deon',
    })
    expect(big.events).toHaveLength(AI_MAX_EVENTS)
  })
})

describe('intentProposalSchema', () => {
  it('accepts a full proposal and rejects an unknown kind', () => {
    expect(intentProposalSchema.safeParse(proposal({})).success).toBe(true)
    expect(intentProposalSchema.safeParse({ ...proposal({}), kind: 'book' }).success).toBe(false)
  })
})

describe('resolveProposal: add', () => {
  it('builds a timed event, for the selected badge when none is named', () => {
    const result = resolve({
      title: 'Lunch with Sam',
      date: '2026-08-12',
      startTime: '13:00',
      endTime: '14:30',
    })
    expect(result).toEqual({
      ok: true,
      value: {
        kind: 'add',
        draft: expect.objectContaining({
          title: 'lunch with sam',
          badgeId: 'deon',
          startsAt: new Date(2026, 7, 12, 13),
          endsAt: new Date(2026, 7, 12, 14, 30),
          isAllDay: false,
          recurrence: null,
        }),
      },
    })
  })

  it('uses a named badge, a repeat, a half day or a run of days', () => {
    const shared = resolve({
      title: 'yoga',
      badgeName: 'US',
      date: '2026-08-12',
      startTime: '07:00',
      recurrence: 'weekly',
    })
    expect(shared.ok && shared.value.kind === 'add' && shared.value.draft).toMatchObject({
      badgeId: 'us',
      recurrence: 'weekly',
    })
    const morning = resolve({ title: 'errands', date: '2026-08-15', dayPeriod: 'am' })
    expect(morning.ok && morning.value.kind === 'add' && morning.value.draft).toMatchObject({
      dayPeriod: 'am',
      startsAt: new Date(2026, 7, 15),
    })
    const trip = resolve({
      title: 'trip',
      date: '2026-09-01',
      endDate: '2026-09-04',
      isAllDay: true,
    })
    expect(trip.ok && trip.value.kind === 'add' && trip.value.draft).toMatchObject({
      isAllDay: true,
      startsAt: new Date(2026, 8, 1),
      endsAt: new Date(2026, 8, 4),
    })
  })

  it('starts a day with no time at 9 am', () => {
    const result = resolve({ title: 'pay rent', date: '2026-08-11' })
    expect(result.ok && result.value.kind === 'add' && result.value.draft.startsAt).toEqual(
      new Date(2026, 7, 11, 9),
    )
  })

  it('is unsure without a title, with a made-up date, or ending before it starts', () => {
    expect(resolve({ date: '2026-08-12', startTime: '13:00' })).toEqual({
      ok: false,
      error: 'unsure',
    })
    expect(resolve({ title: 'x', date: '2026-02-30' })).toEqual({ ok: false, error: 'unsure' })
    expect(resolve({ title: 'x', date: 'friday' })).toEqual({ ok: false, error: 'unsure' })
    expect(
      resolve({ title: 'x', date: '2026-08-12', startTime: '13:00', endTime: '12:00' }),
    ).toEqual({ ok: false, error: 'unsure' })
  })
})

describe('resolveProposal: edit', () => {
  it('moves an event to another day, keeping its time and length', () => {
    const result = resolve({ kind: 'edit', eventId: 'dinner', date: '2026-08-15' })
    expect(result.ok && result.value).toMatchObject({
      kind: 'edit',
      event: dinner,
      draft: {
        title: 'dinner date',
        startsAt: new Date(2026, 7, 15, 19),
        endsAt: new Date(2026, 7, 15, 21),
        location: 'Burnt Ends',
      },
    })
  })

  it('moves to a new time, keeping its length', () => {
    const result = resolve({
      kind: 'edit',
      eventId: 'dinner',
      date: '2026-08-14',
      startTime: '20:00',
    })
    expect(result.ok && result.value.kind === 'edit' && result.value.draft).toMatchObject({
      startsAt: new Date(2026, 7, 14, 20),
      endsAt: new Date(2026, 7, 14, 22),
    })
  })

  it('renames or changes who an event is for, leaving the time alone', () => {
    const result = resolve({
      kind: 'edit',
      eventId: 'dentist',
      title: 'Dental cleaning',
      badgeName: 'ash',
    })
    expect(result.ok && result.value.kind === 'edit' && result.value.draft).toMatchObject({
      title: 'dental cleaning',
      badgeId: 'ash',
      dayPeriod: 'pm',
      startsAt: dentist.startsAt,
    })
  })

  it('is unsure for an id that is not on the calendar, or a change that changes nothing', () => {
    expect(resolve({ kind: 'edit', eventId: 'made-up', date: '2026-08-15' })).toEqual({
      ok: false,
      error: 'unsure',
    })
    expect(resolve({ kind: 'edit', eventId: 'dinner' })).toEqual({ ok: false, error: 'unsure' })
  })
})

describe('resolveProposal: delete', () => {
  it('removes a whole event', () => {
    expect(resolve({ kind: 'delete', eventId: 'dinner' })).toEqual({
      ok: true,
      value: { kind: 'delete', event: dinner },
    })
  })

  it('removes one day of a repeating event when that day is one of its repeats', () => {
    expect(
      resolve({ kind: 'delete', eventId: 'gym', deleteScope: 'one', occurrenceDate: '2026-08-17' }),
    ).toEqual({ ok: true, value: { kind: 'delete-one', event: gym, day: new Date(2026, 7, 17) } })
    expect(
      resolve({ kind: 'delete', eventId: 'gym', deleteScope: 'one', occurrenceDate: '2026-08-18' }),
    ).toEqual({ ok: false, error: 'unsure' })
  })

  it('does not take the morning a night runs into for the day it starts', () => {
    const night = { ...gym, startsAt: new Date(2026, 7, 10, 22), endsAt: new Date(2026, 7, 11, 10) }
    const ask = { kind: 'delete', eventId: 'gym', deleteScope: 'one' } as const
    const options = { events: [night], badges, selectedBadgeId: 'deon' }
    expect(resolveProposal(proposal({ ...ask, occurrenceDate: '2026-08-18' }), options).ok).toBe(
      false,
    )
    expect(resolveProposal(proposal({ ...ask, occurrenceDate: '2026-08-17' }), options).ok).toBe(
      true,
    )
  })

  it('removes the whole event when "one day" is asked of a one-off', () => {
    expect(
      resolve({
        kind: 'delete',
        eventId: 'dinner',
        deleteScope: 'one',
        occurrenceDate: '2026-08-14',
      }),
    ).toEqual({ ok: true, value: { kind: 'delete', event: dinner } })
  })

  it('is unsure for an id that is not on the calendar', () => {
    expect(resolve({ kind: 'delete', eventId: '' })).toEqual({ ok: false, error: 'unsure' })
  })
})

describe('resolveProposal: find and unclear', () => {
  it('answers with the events that exist and drops made-up ids', () => {
    expect(
      resolve({
        kind: 'find',
        matchingEventIds: ['dinner', 'made-up'],
        message: 'Dinner date on Friday at 7pm.',
      }),
    ).toEqual({
      ok: true,
      value: { kind: 'find', message: 'Dinner date on Friday at 7pm.', events: [dinner] },
    })
  })

  it('is unsure when a find has neither an answer nor events', () => {
    expect(resolve({ kind: 'find' })).toEqual({ ok: false, error: 'unsure' })
  })

  it('asks the AI question back, or a plain one when it gave none', () => {
    expect(resolve({ kind: 'unclear', message: 'Which dinner, Friday or Saturday?' })).toEqual({
      ok: true,
      value: { kind: 'unclear', message: 'Which dinner, Friday or Saturday?' },
    })
    expect(resolve({ kind: 'unclear' })).toMatchObject({ ok: true, value: { kind: 'unclear' } })
  })
})
