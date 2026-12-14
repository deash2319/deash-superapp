'use server'

import type { Result } from '@/lib/result'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import { timeZoneSchema } from '../domain/calendar-day.entity'
import type { CalendarError } from '../domain/calendar.constants'
import { findCalendarHouseholdId } from '../infrastructure/calendar-household.supabase-repository'
import { createLiveCalendarContainer } from './calendar-live.container'
import type {
  AddEventInput,
  CalendarBackend,
  CalendarData,
  OccurrenceInput,
  SaveBadgeInput,
  SaveEventInput,
} from './calendar.container'

type Run<T> = (calendar: CalendarBackend) => Promise<Result<T, CalendarError>>

/**
 * Every action starts here: check who is asking and which household they are in, then run the
 * use case against Supabase as that person. An action can be called by anyone who finds it, so
 * it never trusts that the page checked first.
 */
const withCalendar = async <T>(
  timeZone: string,
  run: Run<T>,
): Promise<Result<T, CalendarError>> => {
  const zone = timeZoneSchema.safeParse(timeZone)
  if (!zone.success) return { ok: false, error: 'invalid-input' }
  if (!supabaseEnv()) return { ok: false, error: 'signed-out' }

  const client = await createClient()
  const { data } = await client.auth.getClaims()
  const userId = data?.claims.sub
  if (!userId) return { ok: false, error: 'signed-out' }

  const householdId = await findCalendarHouseholdId(client, userId)
  if (!householdId) return { ok: false, error: 'no-household' }

  return run(createLiveCalendarContainer({ client, householdId, userId, timeZone: zone.data }))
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

export const saveBadgeAction = async (timeZone: string, input: SaveBadgeInput) =>
  withCalendar(timeZone, (c) => c.saveBadge(input))

export const markSeenAction = async (timeZone: string, ids: readonly string[]) =>
  withCalendar(timeZone, (c) => c.markSeen(ids))
