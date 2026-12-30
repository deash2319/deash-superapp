'use server'

import { getViewer } from '@/lib/auth/viewer'
import type { Result } from '@/lib/result'
import { timeZoneSchema } from '../domain/calendar-day.entity'
import type { ViewSettingsChange } from '../domain/calendar-view-settings.entity'
import type { CalendarError } from '../domain/calendar.constants'
import { createSupabaseTimeZoneRepository } from '../infrastructure/calendar-time-zone.supabase-repository'
import { createLiveCalendarContainer } from './calendar-live.container'
import type {
  AddEventInput,
  CalendarBackend,
  CalendarData,
  MoveOccurrenceInput,
  MoveSeriesInput,
  OccurrenceInput,
  PutBackOccurrenceInput,
  SaveBadgeInput,
  SaveEventInput,
} from './calendar.container'

type Run<T> = (calendar: CalendarBackend) => Promise<Result<T, CalendarError>>

/**
 * Every action starts here: check who is asking and which household they are in (`getViewer`,
 * from the sign-in token), then run the use case against Supabase as that person. An action can be called by anyone who finds it, so
 * it never trusts that the page checked first.
 */
const withCalendar = async <T>(
  timeZone: string,
  run: Run<T>,
): Promise<Result<T, CalendarError>> => {
  const zone = timeZoneSchema.safeParse(timeZone)
  if (!zone.success) return { ok: false, error: 'invalid-input' }
  const viewer = await getViewer()
  if (!viewer.ok) return viewer
  const { client, householdId, userId } = viewer.value
  return run(createLiveCalendarContainer({ client, householdId, userId, timeZone: zone.data }))
}

/** Keeps the phone's time zone, so the daily summaries come at the right time where it is. */
export const saveTimeZoneAction = async (
  timeZone: string,
): Promise<Result<null, CalendarError>> => {
  const zone = timeZoneSchema.safeParse(timeZone)
  if (!zone.success) return { ok: false, error: 'invalid-input' }
  const viewer = await getViewer()
  if (!viewer.ok) return viewer
  await createSupabaseTimeZoneRepository(viewer.value).save(zone.data)
  return { ok: true, value: null }
}

// Each action takes the phone's time zone first, so "repeat until 31 December" means the
// phone's 31 December and not the server's.

export const loadCalendarAction = async (
  timeZone: string,
): Promise<Result<CalendarData, CalendarError>> => withCalendar(timeZone, (c) => c.load())

export const addEventAction = async (timeZone: string, input: AddEventInput) =>
  withCalendar(timeZone, (c) => c.addEvent(input))

export const saveEventAction = async (timeZone: string, input: SaveEventInput) =>
  withCalendar(timeZone, (c) => c.saveEvent(input))

export const deleteEventsAction = async (timeZone: string, ids: readonly string[]) =>
  withCalendar(timeZone, (c) => c.deleteEvents(ids))

export const restoreEventsAction = async (timeZone: string, ids: readonly string[]) =>
  withCalendar(timeZone, (c) => c.restoreEvents(ids))

export const skipDayAction = async (timeZone: string, input: OccurrenceInput) =>
  withCalendar(timeZone, (c) => c.skipDay(input))

export const unskipDayAction = async (timeZone: string, input: OccurrenceInput) =>
  withCalendar(timeZone, (c) => c.unskipDay(input))

export const moveOccurrenceAction = async (timeZone: string, input: MoveOccurrenceInput) =>
  withCalendar(timeZone, (c) => c.moveOccurrence(input))

export const putBackOccurrenceAction = async (timeZone: string, input: PutBackOccurrenceInput) =>
  withCalendar(timeZone, (c) => c.putBackOccurrence(input))

export const moveSeriesAction = async (timeZone: string, input: MoveSeriesInput) =>
  withCalendar(timeZone, (c) => c.moveSeries(input))

export const saveBadgeAction = async (timeZone: string, input: SaveBadgeInput) =>
  withCalendar(timeZone, (c) => c.saveBadge(input))

export const markSeenAction = async (timeZone: string, ids: readonly string[]) =>
  withCalendar(timeZone, (c) => c.markSeen(ids))

export const saveViewSettingsAction = async (timeZone: string, change: ViewSettingsChange) =>
  withCalendar(timeZone, (c) => c.saveViewSettings(change))
