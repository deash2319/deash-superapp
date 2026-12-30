import { beforeEach, expect, it } from 'vitest'
import { draftOf, type CalendarEvent } from '../domain/calendar-event.entity'
import { createMemoryEventRepository } from './calendar-event.memory-repository'
import type { EventRepository } from './calendar-event.repository'
import { moveSeries } from './calendar-move-series.use-case'

const gym: CalendarEvent = {
  id: 'gym',
  title: 'gym',
  badgeId: 'b1',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 11, 7, 19),
  endsAt: new Date(2026, 11, 7, 20),
  recurrence: 'weekly',
  recursUntil: null,
  skippedDates: ['2026-12-14', '2026-12-28'],
  location: null,
  notes: null,
  link: null,
  createdBy: 'u2',
  createdAt: new Date(2026, 11, 1),
}
const draft = {
  ...draftOf(gym),
  startsAt: new Date(2026, 11, 8, 19),
  endsAt: new Date(2026, 11, 8, 20),
}
const there = {
  id: 'gym',
  draft,
  skippedDates: ['2026-12-15', '2026-12-29'],
  was: draftOf(gym),
  // The order they were taken out in says nothing.
  wasSkipped: ['2026-12-28', '2026-12-14'],
}

let events: EventRepository
beforeEach(() => {
  events = createMemoryEventRepository([gym])
})

it('moves the series with the days taken out of it, and back again', async () => {
  expect(await moveSeries({ events })(there)).toEqual({ ok: true, value: undefined })
  expect(await events.findById('gym')).toMatchObject({
    ...draft,
    skippedDates: ['2026-12-15', '2026-12-29'],
    createdBy: 'u2',
  })
  const back = {
    id: 'gym',
    draft: draftOf(gym),
    skippedDates: gym.skippedDates,
    was: draft,
    wasSkipped: there.skippedDates,
  }
  expect(await moveSeries({ events })(back)).toEqual({ ok: true, value: undefined })
  expect(await events.findById('gym')).toMatchObject(gym)
})

it('writes nothing over an edit, or a day the other person took out meanwhile', async () => {
  for (const theirs of [{ title: 'pilates' }, { skippedDates: ['2026-12-14'] }]) {
    events = createMemoryEventRepository([{ ...gym, ...theirs }])
    expect(await moveSeries({ events })(there)).toEqual({ ok: false, error: 'changed-meanwhile' })
    expect(await events.findById('gym')).toMatchObject(theirs)
  }
})

it('refuses days that are not days, and an event that is gone', async () => {
  expect(await moveSeries({ events })({ ...there, skippedDates: ['soon'] })).toEqual({
    ok: false,
    error: 'invalid-input',
  })
  await events.softDelete(['gym'])
  expect(await moveSeries({ events })(there)).toEqual({ ok: false, error: 'not-found' })
})
