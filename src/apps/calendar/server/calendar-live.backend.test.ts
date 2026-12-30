import { describe, expect, it, vi } from 'vitest'
import * as actions from './calendar-data.actions'
import { browserTimeZone, createLiveCalendarBackend } from './calendar-live.backend'

vi.mock('./calendar-data.actions', () => {
  const ok = async () => ({ ok: true, value: undefined })
  return {
    loadCalendarAction: vi.fn(ok),
    addEventAction: vi.fn(ok),
    saveEventAction: vi.fn(ok),
    deleteEventsAction: vi.fn(ok),
    restoreEventsAction: vi.fn(ok),
    skipDayAction: vi.fn(ok),
    unskipDayAction: vi.fn(ok),
    moveOccurrenceAction: vi.fn(ok),
    putBackOccurrenceAction: vi.fn(ok),
    moveSeriesAction: vi.fn(ok),
    saveBadgeAction: vi.fn(ok),
    markSeenAction: vi.fn(ok),
    saveViewSettingsAction: vi.fn(ok),
  }
})

describe('the live backend', () => {
  it('sends every call to its server action with the phone’s time zone', async () => {
    const backend = createLiveCalendarBackend(() => 'Asia/Singapore')
    const occurrence = { id: 'e1', day: '2026-08-14' }
    const draft = { id: 'e1', draft: {} as never }
    const edit = { ...draft, was: {} as never }
    await backend.load()
    await backend.addEvent(draft)
    await backend.saveEvent(edit)
    await backend.deleteEvents(['e1'])
    await backend.restoreEvents(['e1'])
    await backend.skipDay(occurrence)
    await backend.unskipDay(occurrence)
    const move = { ...occurrence, ...edit, copyId: 'e2' }
    const back = { ...occurrence, copyId: 'e2', was: {} as never }
    const series = { ...edit, skippedDates: [], wasSkipped: [] }
    await backend.moveOccurrence(move)
    await backend.putBackOccurrence(back)
    await backend.moveSeries(series)
    await backend.saveBadge({ id: 'b1', change: {} })
    await backend.markSeen(['e1'])
    await backend.saveViewSettings({ laptopLayout: 'phone' })
    const zone = 'Asia/Singapore'
    expect(actions.loadCalendarAction).toHaveBeenCalledWith(zone)
    expect(actions.addEventAction).toHaveBeenCalledWith(zone, draft)
    expect(actions.saveEventAction).toHaveBeenCalledWith(zone, edit)
    expect(actions.deleteEventsAction).toHaveBeenCalledWith(zone, ['e1'])
    expect(actions.restoreEventsAction).toHaveBeenCalledWith(zone, ['e1'])
    expect(actions.skipDayAction).toHaveBeenCalledWith(zone, occurrence)
    expect(actions.unskipDayAction).toHaveBeenCalledWith(zone, occurrence)
    expect(actions.moveOccurrenceAction).toHaveBeenCalledWith(zone, move)
    expect(actions.putBackOccurrenceAction).toHaveBeenCalledWith(zone, back)
    expect(actions.moveSeriesAction).toHaveBeenCalledWith(zone, series)
    expect(actions.saveBadgeAction).toHaveBeenCalledWith(zone, { id: 'b1', change: {} })
    expect(actions.markSeenAction).toHaveBeenCalledWith(zone, ['e1'])
    expect(actions.saveViewSettingsAction).toHaveBeenCalledWith(zone, { laptopLayout: 'phone' })
  })

  it('reads the browser’s time zone by default', async () => {
    expect(browserTimeZone()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
    await createLiveCalendarBackend().load()
    expect(actions.loadCalendarAction).toHaveBeenLastCalledWith(browserTimeZone())
  })
})
