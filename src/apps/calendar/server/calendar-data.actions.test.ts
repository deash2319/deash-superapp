import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addEventAction,
  deleteEventsAction,
  loadCalendarAction,
  markSeenAction,
  restoreEventsAction,
  saveBadgeAction,
  saveEventAction,
  saveTimeZoneAction,
  saveViewSettingsAction,
  skipDayAction,
  moveOccurrenceAction,
  moveSeriesAction,
  putBackOccurrenceAction,
  unskipDayAction,
} from './calendar-data.actions'
import { createLiveCalendarContainer } from './calendar-live.container'

const viewer = vi.hoisted(() => ({ getViewer: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => viewer)
vi.mock('./calendar-live.container', () => ({ createLiveCalendarContainer: vi.fn() }))

const saveZone = vi.hoisted(() => vi.fn())
vi.mock('../infrastructure/calendar-time-zone.supabase-repository', () => ({
  createSupabaseTimeZoneRepository: vi.fn(() => ({ save: saveZone })),
}))

const ok = { ok: true, value: undefined }
const calendar = {
  load: vi.fn(async () => ({ ok: true, value: 'calendar' })),
  addEvent: vi.fn(async () => ok),
  saveEvent: vi.fn(async () => ok),
  deleteEvents: vi.fn(async () => ok),
  restoreEvents: vi.fn(async () => ok),
  skipDay: vi.fn(async () => ok),
  unskipDay: vi.fn(async () => ok),
  moveOccurrence: vi.fn(async () => ok),
  putBackOccurrence: vi.fn(async () => ok),
  moveSeries: vi.fn(async () => ok),
  saveBadge: vi.fn(async () => ok),
  markSeen: vi.fn(async () => ok),
  saveViewSettings: vi.fn(async () => ok),
}
const client = { name: 'client' }

const signIn = (userId: string | null, householdId: string | null = 'h1') => {
  viewer.getViewer.mockResolvedValue(
    !userId
      ? { ok: false, error: 'signed-out' }
      : !householdId
        ? { ok: false, error: 'no-household' }
        : { ok: true, value: { client, userId, householdId } },
  )
  vi.mocked(createLiveCalendarContainer).mockReturnValue(calendar as never)
}

const SG = 'Asia/Singapore'

beforeEach(() => {
  vi.clearAllMocks()
  signIn('u1')
})

describe('the calendar’s server actions', () => {
  it('load as the signed-in person, in their household and time zone', async () => {
    await expect(loadCalendarAction(SG)).resolves.toEqual({ ok: true, value: 'calendar' })
    expect(createLiveCalendarContainer).toHaveBeenCalledWith({
      client,
      householdId: 'h1',
      userId: 'u1',
      timeZone: SG,
    })
  })

  it('save the time zone of someone signed in, when it is a real one', async () => {
    await expect(saveTimeZoneAction('Europe/London')).resolves.toEqual({ ok: true, value: null })
    expect(saveZone).toHaveBeenCalledExactlyOnceWith('Europe/London')
    await expect(saveTimeZoneAction('Mars/Olympus')).resolves.toMatchObject({ ok: false })
    signIn(null)
    await expect(saveTimeZoneAction(SG)).resolves.toEqual({ ok: false, error: 'signed-out' })
    expect(saveZone).toHaveBeenCalledTimes(1)
  })

  it('pass each change to its use case', async () => {
    const occurrence = { id: 'e1', day: '2026-08-14' }
    await addEventAction(SG, { id: 'e1', draft: {} as never })
    await saveEventAction(SG, { id: 'e1', draft: {} as never, was: {} as never })
    await deleteEventsAction(SG, ['e1'])
    await restoreEventsAction(SG, ['e1'])
    await skipDayAction(SG, occurrence)
    await unskipDayAction(SG, occurrence)
    const move = { ...occurrence, copyId: 'e2', draft: {} as never, was: {} as never }
    const back = { ...occurrence, copyId: 'e2', was: {} as never }
    const series = {
      id: 'e1',
      draft: {} as never,
      skippedDates: [],
      was: {} as never,
      wasSkipped: [],
    }
    await moveOccurrenceAction(SG, move)
    await putBackOccurrenceAction(SG, back)
    await moveSeriesAction(SG, series)
    await saveBadgeAction(SG, { id: 'b1', change: { name: 'd' } })
    await markSeenAction(SG, ['e1'])
    await saveViewSettingsAction(SG, { laptopLayout: 'phone' })
    expect(calendar.addEvent).toHaveBeenCalledWith({ id: 'e1', draft: {} })
    expect(calendar.saveEvent).toHaveBeenCalledWith({ id: 'e1', draft: {}, was: {} })
    expect(calendar.deleteEvents).toHaveBeenCalledWith(['e1'])
    expect(calendar.restoreEvents).toHaveBeenCalledWith(['e1'])
    expect(calendar.skipDay).toHaveBeenCalledWith(occurrence)
    expect(calendar.unskipDay).toHaveBeenCalledWith(occurrence)
    expect(calendar.moveOccurrence).toHaveBeenCalledWith(move)
    expect(calendar.putBackOccurrence).toHaveBeenCalledWith(back)
    expect(calendar.moveSeries).toHaveBeenCalledWith(series)
    expect(calendar.saveBadge).toHaveBeenCalledWith({ id: 'b1', change: { name: 'd' } })
    expect(calendar.markSeen).toHaveBeenCalledWith(['e1'])
    expect(calendar.saveViewSettings).toHaveBeenCalledWith({ laptopLayout: 'phone' })
  })

  it('refuse a time zone that does not exist', async () => {
    await expect(loadCalendarAction('Mars/Olympus')).resolves.toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(viewer.getViewer).not.toHaveBeenCalled()
  })

  it('refuse someone signed out, or a deployment without Supabase', async () => {
    signIn(null)
    await expect(deleteEventsAction(SG, ['e1'])).resolves.toEqual({
      ok: false,
      error: 'signed-out',
    })
    expect(calendar.deleteEvents).not.toHaveBeenCalled()
  })

  it('refuse someone in no household', async () => {
    signIn('u1', null)
    await expect(loadCalendarAction(SG)).resolves.toEqual({ ok: false, error: 'no-household' })
    expect(createLiveCalendarContainer).not.toHaveBeenCalled()
  })
})
