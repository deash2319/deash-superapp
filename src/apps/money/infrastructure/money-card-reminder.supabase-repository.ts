import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type {
  CardReminderRepository,
  ReminderHousehold,
} from '../application/money-card-reminder.repository'
import {
  CARD_CHECK_COLUMNS,
  CARD_COLUMNS,
  cardCheckRowSchema,
  cardRowSchema,
  toCard,
  toCardCheck,
} from './money-card.mappers'
import { readAll, unwrap } from './money-rows.supabase-repository'

const UNIQUE_VIOLATION = '23505'

const householdOf = z.object({ household_id: z.string() })
const memberRowSchema = z.object({ household_id: z.string(), user_id: z.string() })
const profileRowSchema = z.object({ id: z.string(), display_name: z.string() })
const timeZoneRowSchema = z.object({
  user_id: z.string(),
  app_slug: z.string(),
  time_zone: z.string().min(1).max(64),
})

const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

const groupBy = <T>(rows: readonly { householdId: string; value: T }[]) => {
  const by = new Map<string, T[]>()
  for (const { householdId, value } of rows)
    by.set(householdId, [...(by.get(householdId) ?? []), value])
  return by
}

/**
 * Cards, ticks, members and names in every household, for the scheduled card reminders.
 * DECISION: the service role, which skips RLS, because nobody is signed in when the schedule
 * runs — ADR-0010. It reads only live rows and writes only the record of each send.
 */
export const createSupabaseCardReminderRepository = (
  admin: SupabaseClient,
): CardReminderRepository => ({
  listTimeZones: async () => {
    const rows = await readAll('list time zones', (from, to) =>
      admin
        .schema('core')
        .from('user_app_prefs')
        .select('user_id, app_slug, time_zone')
        .in('app_slug', ['money', 'calendar'])
        .eq('is_deleted', false)
        .not('time_zone', 'is', null)
        .order('id')
        .range(from, to),
    )
    // Money's own zone first; Calendar's, saved the same way, for someone who has not opened
    // Money since; a zone this server does not know is left out, so that person keeps the default.
    const zones = new Map<string, string>()
    const known = rows.flatMap((row) => {
      const parsed = timeZoneRowSchema.safeParse(row)
      return parsed.success && isTimeZone(parsed.data.time_zone) ? [parsed.data] : []
    })
    for (const slug of ['calendar', 'money']) {
      for (const row of known) if (row.app_slug === slug) zones.set(row.user_id, row.time_zone)
    }
    return zones
  },

  listHouseholds: async () => {
    const cardRows = await readAll('list cards for reminders', (from, to) =>
      admin
        .schema('money')
        .from('cards')
        .select(`household_id, ${CARD_COLUMNS}`)
        .eq('is_deleted', false)
        .order('id')
        .range(from, to),
    )
    const cards = cardRows
      .map((row) => ({
        householdId: householdOf.parse(row).household_id,
        value: toCard(cardRowSchema.parse(row)),
      }))
      .filter(
        ({ value }) =>
          value.billCheckDay !== null || value.feeCheck !== null || value.expiry !== null,
      )
    const ids = [...new Set(cards.map(({ householdId }) => householdId))]
    if (ids.length === 0) return []

    const [checkRows, memberRows] = await Promise.all([
      readAll('list card checks for reminders', (from, to) =>
        admin
          .schema('money')
          .from('card_checks')
          .select(`household_id, ${CARD_CHECK_COLUMNS}`)
          .in('household_id', ids)
          .eq('is_deleted', false)
          .order('id')
          .range(from, to),
      ),
      readAll('list members for reminders', (from, to) =>
        admin
          .schema('core')
          .from('household_members')
          .select('household_id, user_id')
          .in('household_id', ids)
          .eq('is_deleted', false)
          .order('id')
          .range(from, to),
      ),
    ])
    const members = memberRows.map((row) => memberRowSchema.parse(row))
    const userIds = [...new Set(members.map(({ user_id }) => user_id))]
    const profileRows =
      userIds.length === 0
        ? []
        : ((unwrap(
            await admin
              .schema('core')
              .from('profiles')
              .select('id, display_name')
              .in('id', userIds)
              .eq('is_deleted', false),
            'list names for reminders',
          ) as unknown[] | null) ?? [])
    const names = new Map(
      profileRows.flatMap((row) => {
        const parsed = profileRowSchema.safeParse(row)
        return parsed.success ? [[parsed.data.id, parsed.data.display_name] as const] : []
      }),
    )

    const cardsBy = groupBy(cards)
    const checksBy = groupBy(
      checkRows.map((row) => ({
        householdId: householdOf.parse(row).household_id,
        value: toCardCheck(cardCheckRowSchema.parse(row)),
      })),
    )
    const membersBy = groupBy(
      members.map((member) => ({ householdId: member.household_id, value: member.user_id })),
    )
    return ids.map((id): ReminderHousehold => {
      const memberIds = membersBy.get(id) ?? []
      return {
        id,
        memberIds,
        names: new Map(
          memberIds.flatMap((userId) =>
            names.has(userId) ? [[userId, names.get(userId) ?? '']] : [],
          ),
        ),
        cards: cardsBy.get(id) ?? [],
        checks: checksBy.get(id) ?? [],
      }
    })
  },

  claim: async ({ householdId, userId, cardId, kind, period, round, forDate }) => {
    const response = await admin.schema('money').from('card_reminder_sends').insert({
      household_id: householdId,
      user_id: userId,
      card_id: cardId,
      kind,
      period,
      round,
      for_date: forDate,
    })
    if (response.error?.code === UNIQUE_VIOLATION) return false
    unwrap(response, 'record card reminder')
    return true
  },

  release: async ({ userId, cardId, kind, period, round }) => {
    unwrap(
      await admin
        .schema('money')
        .from('card_reminder_sends')
        .update({ is_deleted: true, deleted_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('card_id', cardId)
        .eq('kind', kind)
        .eq('period', period)
        .eq('round', round)
        .eq('is_deleted', false),
      'take back card reminder',
    )
  },
})
