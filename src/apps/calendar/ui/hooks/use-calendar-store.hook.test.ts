import { describe, expect, it, vi } from 'vitest'
import { dateKey } from '../../domain/calendar-day.entity'
import { draftOf, type EventDraft } from '../../domain/calendar-event.entity'
import {
  createCalendarMocks,
  createMockCalendarContainer,
  MOCK_USER_ID,
  type CalendarData,
} from '../../server/calendar.container'
import { calendarReducer, saveAction, withEventId } from './use-calendar-store.hook'

const now = new Date(2026, 7, 10, 12)
const start = () => createCalendarMocks(now)

const draft: EventDraft = {
  title: 'picnic',
  badgeId: 'badge-us',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 7, 15, 11),
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  location: null,
  notes: null,
  link: null,
}

describe('calendarReducer', () => {
  it('adds an event as the signed-in person, in start order', () => {
    const data = calendarReducer(start(), { type: 'addEvent', draft, now })
    const added = data.events.find((event) => event.title === 'picnic')
    expect(added).toMatchObject({ createdBy: MOCK_USER_ID, skippedDates: [] })
    const starts = data.events.map((event) => event.startsAt.getTime())
    expect(starts).toEqual([...starts].sort((a, b) => a - b))
  })

  it('saves changes but keeps skipped days and who made it', () => {
    const data = calendarReducer(start(), {
      type: 'saveEvent',
      id: 'mock-gym',
      draft: { ...draft, title: 'gym (legs)', recurrence: 'weekly' },
      was: draft,
    })
    const gym = data.events.find((event) => event.id === 'mock-gym')
    expect(gym?.title).toBe('gym (legs)')
    expect(gym?.skippedDates).toHaveLength(1)
    expect(gym?.createdBy).toBe('member-ash')
  })

  it('hides deleted events and can put them back', () => {
    const before = start()
    const deleted = calendarReducer(before, { type: 'deleteEvents', ids: ['mock-dinner'] })
    expect(deleted.events.some((event) => event.id === 'mock-dinner')).toBe(false)
    const dinner = before.events.filter((event) => event.id === 'mock-dinner')
    const restored = calendarReducer(deleted, { type: 'restoreEvents', events: dinner })
    expect(restored.events.filter((event) => event.id === 'mock-dinner')).toHaveLength(1)
    // Restoring twice adds nothing.
    expect(
      calendarReducer(restored, { type: 'restoreEvents', events: dinner }).events,
    ).toHaveLength(restored.events.length)
  })

  it('skips one day of a repeat', () => {
    const day = new Date(2026, 7, 17, 7)
    const data = calendarReducer(start(), { type: 'skipDay', id: 'mock-gym', day })
    expect(data.events.find((event) => event.id === 'mock-gym')?.skippedDates).toContain(
      dateKey(day),
    )
  })

  it('brings a skipped day back and keeps the other skipped days', () => {
    const day = new Date(2026, 7, 24, 7)
    const skipped = calendarReducer(start(), { type: 'skipDay', id: 'mock-gym', day })
    const before = skipped.events.find((event) => event.id === 'mock-gym')?.skippedDates ?? []
    const data = calendarReducer(skipped, { type: 'unskipDay', id: 'mock-gym', day })
    expect(data.events.find((event) => event.id === 'mock-gym')?.skippedDates).toEqual(
      before.filter((key) => key !== dateKey(day)),
    )
  })

  it('moves one day of a repeat into an event of its own, and puts it back', () => {
    const day = new Date(2026, 7, 24)
    const gym = start().events.find((event) => event.id === 'mock-gym')
    if (!gym) throw new Error('The sample calendar has no gym')
    const was = draftOf(gym)
    const copy = { ...was, recurrence: null, startsAt: new Date(2026, 7, 25, 7), endsAt: null }
    const move = { id: 'mock-gym', day, copyId: 'copy', now }
    const moved = calendarReducer(start(), { type: 'moveOccurrence', ...move, draft: copy, was })
    const find = (data: CalendarData, id: string) => data.events.find((event) => event.id === id)
    expect(find(moved, 'mock-gym')?.skippedDates).toContain('2026-08-24')
    expect(find(moved, 'copy')).toMatchObject({ ...copy, skippedDates: [] })
    const back = calendarReducer(moved, { type: 'putBackOccurrence', ...move, was: copy })
    expect(find(back, 'copy')).toBeUndefined()
    expect(find(back, 'mock-gym')).toEqual(gym)
  })

  it('moves a series with the days taken out of it', () => {
    const gym = start().events.find((event) => event.id === 'mock-gym')
    if (!gym) throw new Error('The sample calendar has no gym')
    const draft = { ...draftOf(gym), startsAt: new Date(2026, 7, 4, 7) }
    const data = calendarReducer(start(), {
      type: 'moveSeries',
      id: 'mock-gym',
      draft,
      skippedDates: ['2026-08-18'],
      was: draftOf(gym),
      wasSkipped: gym.skippedDates,
    })
    expect(data.events.find((event) => event.id === 'mock-gym')).toMatchObject({
      ...draft,
      skippedDates: ['2026-08-18'],
    })
  })

  it('renames and recolours a badge', () => {
    const data = calendarReducer(start(), {
      type: 'saveBadge',
      id: 'badge-us',
      change: { name: 'both', colour: '#123456' },
    })
    expect(data.badges.find((badge) => badge.id === 'badge-us')).toMatchObject({
      name: 'both',
      colour: '#123456',
    })
  })

  it('marks events as seen once', () => {
    const data = calendarReducer(start(), { type: 'markSeen', ids: ['mock-gym', 'mock-offsite'] })
    expect(data.seenEventIds).toEqual(['mock-gym', 'mock-offsite'])
  })

  it('changes one view setting and keeps the other', () => {
    const data = calendarReducer(start(), {
      type: 'saveViewSettings',
      change: { laptopLayout: 'phone' },
    })
    expect(data.viewSettings).toEqual({ laptopLayout: 'phone', showsFreeEvenings: false })
  })
})

describe('withEventId', () => {
  it('gives an added event an id once and leaves other changes alone', () => {
    const added = withEventId({ type: 'addEvent', draft, now })
    expect(added).toMatchObject({ type: 'addEvent', id: expect.any(String) })
    expect(withEventId(added)).toBe(added)
    const seen = { type: 'markSeen', ids: ['e1'] } as const
    expect(withEventId(seen)).toBe(seen)
  })

  it('keeps that id when the reducer shows the event', () => {
    const action = withEventId({ type: 'addEvent', draft, now })
    const data = calendarReducer(start(), action)
    expect(data.events.some((event) => action.type === 'addEvent' && event.id === action.id)).toBe(
      true,
    )
  })
})

describe('saveAction', () => {
  const backend = () => {
    const app = createMockCalendarContainer('sample', now)
    const calls = {
      addEvent: vi.spyOn(app, 'addEvent'),
      saveEvent: vi.spyOn(app, 'saveEvent'),
      deleteEvents: vi.spyOn(app, 'deleteEvents'),
      restoreEvents: vi.spyOn(app, 'restoreEvents'),
      skipDay: vi.spyOn(app, 'skipDay'),
      unskipDay: vi.spyOn(app, 'unskipDay'),
      moveOccurrence: vi.spyOn(app, 'moveOccurrence'),
      putBackOccurrence: vi.spyOn(app, 'putBackOccurrence'),
      moveSeries: vi.spyOn(app, 'moveSeries'),
      saveBadge: vi.spyOn(app, 'saveBadge'),
      markSeen: vi.spyOn(app, 'markSeen'),
      saveViewSettings: vi.spyOn(app, 'saveViewSettings'),
    }
    return { app, calls }
  }

  it('sends each change to the matching backend call', async () => {
    const { app, calls } = backend()
    const gym = start().events.find((event) => event.id === 'mock-gym')
    const day = new Date(2026, 7, 24)
    const was = { ...draft, title: 'dinner date' }

    await saveAction(app, { type: 'addEvent', draft, now, id: 'new-id' })
    await saveAction(app, { type: 'saveEvent', id: 'mock-dinner', draft, was })
    await saveAction(app, { type: 'deleteEvents', ids: ['mock-dinner'] })
    await saveAction(app, { type: 'restoreEvents', events: gym ? [gym] : [] })
    await saveAction(app, { type: 'skipDay', id: 'mock-gym', day })
    await saveAction(app, { type: 'unskipDay', id: 'mock-gym', day })
    const moved = { id: 'mock-gym', copyId: 'copy', was }
    const series = { id: 'mock-gym', draft, skippedDates: ['2026-08-25'], was, wasSkipped: [] }
    await saveAction(app, { type: 'moveOccurrence', ...moved, day, draft, now })
    await saveAction(app, { type: 'putBackOccurrence', ...moved, day })
    await saveAction(app, { type: 'moveSeries', ...series })
    await saveAction(app, { type: 'saveBadge', id: 'badge-us', change: { name: 'both' } })
    await saveAction(app, { type: 'markSeen', ids: ['mock-gym'] })
    await saveAction(app, { type: 'saveViewSettings', change: { laptopLayout: 'phone' } })

    expect(calls.addEvent).toHaveBeenCalledWith({ id: 'new-id', draft })
    expect(calls.saveEvent).toHaveBeenCalledWith({ id: 'mock-dinner', draft, was })
    expect(calls.deleteEvents).toHaveBeenCalledWith(['mock-dinner'])
    expect(calls.restoreEvents).toHaveBeenCalledWith(['mock-gym'])
    // Days go as the phone's local date, which is what the series skips.
    expect(calls.skipDay).toHaveBeenCalledWith({ id: 'mock-gym', day: dateKey(day) })
    expect(calls.unskipDay).toHaveBeenCalledWith({ id: 'mock-gym', day: dateKey(day) })
    expect(calls.moveOccurrence).toHaveBeenCalledWith({ ...moved, day: dateKey(day), draft })
    expect(calls.putBackOccurrence).toHaveBeenCalledWith({ ...moved, day: dateKey(day) })
    expect(calls.moveSeries).toHaveBeenCalledWith(series)
    expect(calls.saveBadge).toHaveBeenCalledWith({ id: 'badge-us', change: { name: 'both' } })
    expect(calls.markSeen).toHaveBeenCalledWith(['mock-gym'])
    expect(calls.saveViewSettings).toHaveBeenCalledWith({ laptopLayout: 'phone' })
  })

  it('saves nothing for a sample reset', async () => {
    const { app } = backend()
    expect(await saveAction(app, { type: 'replaceAll', data: start() })).toEqual({
      ok: true,
      value: undefined,
    })
  })
})
