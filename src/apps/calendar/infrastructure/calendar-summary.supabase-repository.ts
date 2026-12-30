import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type {
  SummaryHousehold,
  SummaryRepository,
} from '../application/calendar-summary.repository'
import { timeZoneSchema } from '../domain/calendar-day.entity'
import { shiftDayKey } from '../domain/calendar-zoned-day.entity'
import {
  calendarDbError,
  readAllRows,
  UNIQUE_VIOLATION,
} from './calendar-household.supabase-repository'
import { BADGE_COLUMNS, EVENT_COLUMNS, toBadge, toEvent, zonedMidnight } from './calendar.mappers'

const householdOf = z.object({ household_id: z.string() })
const timeZoneRowSchema = z.object({ user_id: z.string(), time_zone: timeZoneSchema })
const memberRowSchema = z.object({ household_id: z.string(), user_id: z.string() })

const group = <T>(rows: readonly { householdId: string; value: T }[]) => {
  const byHousehold = new Map<string, T[]>()
  for (const { householdId, value } of rows) {
    byHousehold.set(householdId, [...(byHousehold.get(householdId) ?? []), value])
  }
  return byHousehold
}

/**
 * Events, badges and members in every household, for the scheduled summary sender.
 * DECISION: the service role, which skips RLS, because nobody is signed in when the schedule
 * runs — ADR-0010. It reads only live rows and writes only the record of each send.
 */
export const createSupabaseSummaryRepository = (admin: SupabaseClient): SummaryRepository => ({
  listTimeZones: async () => {
    const rows = await readAllRows('list time zones', (first, last) =>
      admin
        .schema('core')
        .from('user_app_prefs')
        .select('user_id, time_zone')
        .eq('app_slug', 'calendar')
        .eq('is_deleted', false)
        .not('time_zone', 'is', null)
        .order('id')
        .range(first, last),
    )
    // One this server does not know is left out, so that person keeps the default.
    const known = rows.flatMap((row) => {
      const parsed = timeZoneRowSchema.safeParse(row)
      return parsed.success ? [[parsed.data.user_id, parsed.data.time_zone] as const] : []
    })
    return new Map(known)
  },
  listHouseholds: async (firstDay, lastDay, timeZone) => {
    // A day wider on each side: an all-day event is stored at midnight where it was added, which
    // can be most of a day away from midnight here. The summary itself keeps only its own days.
    const from = zonedMidnight(shiftDayKey(firstDay, -1), timeZone).toISOString()
    const until = zonedMidnight(shiftDayKey(lastDay, 2), timeZone).toISOString()
    // Started before the span ends, and either repeats or reaches into the span.
    const eventRows = await readAllRows('list events for summaries', (first, last) =>
      admin
        .schema('calendar')
        .from('events')
        .select(`household_id, ${EVENT_COLUMNS}`)
        .eq('is_deleted', false)
        .lt('starts_at', until)
        .or(`recurrence.not.is.null,starts_at.gte.${from},ends_at.gte.${from}`)
        .order('id')
        .range(first, last),
    )

    const events = eventRows.map((row) => ({
      householdId: householdOf.parse(row).household_id,
      value: toEvent(row, timeZone),
    }))
    const ids = [...new Set(events.map((event) => event.householdId))]
    if (ids.length === 0) return []

    const [badgeResult, memberResult] = await Promise.all([
      admin
        .schema('calendar')
        .from('badges')
        .select(`household_id, ${BADGE_COLUMNS}`)
        .in('household_id', ids)
        .eq('is_deleted', false),
      admin
        .schema('core')
        .from('household_members')
        .select('household_id, user_id')
        .in('household_id', ids)
        .eq('is_deleted', false),
    ])
    if (badgeResult.error) throw calendarDbError('list badges for summaries', badgeResult.error)
    if (memberResult.error) throw calendarDbError('list members for summaries', memberResult.error)

    const eventsBy = group(events)
    const badgesBy = group(
      (badgeResult.data ?? []).map((row) => ({
        householdId: householdOf.parse(row).household_id,
        value: toBadge(row),
      })),
    )
    const membersBy = group(
      (memberResult.data ?? []).map((row) => {
        const member = memberRowSchema.parse(row)
        return { householdId: member.household_id, value: member.user_id }
      }),
    )
    return ids.map((id): SummaryHousehold => ({
      id,
      memberIds: membersBy.get(id) ?? [],
      badges: badgesBy.get(id) ?? [],
      events: eventsBy.get(id) ?? [],
    }))
  },
  claim: async ({ householdId, userId, kind, forDate }) => {
    // A live row for the same person, summary and day already exists when a run repeats.
    const { error } = await admin.schema('calendar').from('summary_sends').insert({
      household_id: householdId,
      user_id: userId,
      kind,
      for_date: forDate,
    })
    if (error?.code === UNIQUE_VIOLATION) return false
    if (error) throw calendarDbError('record summary', error)
    return true
  },
  release: async ({ userId, kind, forDate }) => {
    const { error } = await admin
      .schema('calendar')
      .from('summary_sends')
      .update({ is_deleted: true, deleted_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('kind', kind)
      .eq('for_date', forDate)
      .eq('is_deleted', false)
    if (error) throw calendarDbError('take back summary', error)
  },
})
