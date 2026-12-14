import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { ReminderRepository } from '../application/aligner-reminder.repository'
import type { ReminderBreak } from '../domain/aligner-reminder.entity'
import { alignerDbError } from './aligner-household.supabase-repository'

const when = z.coerce.date()

// The break and, through its treatment, who wears the aligners.
export const REMINDER_COLUMNS =
  'id, started_at, reminded_30_at, reminded_60_at, treatments!inner(wearer_id)'

const reminderRowSchema = z.object({
  id: z.string(),
  started_at: when,
  reminded_30_at: when.nullable(),
  reminded_60_at: when.nullable(),
  treatments: z.object({ wearer_id: z.string() }),
})

export const toReminderBreak = (row: unknown): ReminderBreak => {
  const r = reminderRowSchema.parse(row)
  return {
    id: r.id,
    wearerId: r.treatments.wearer_id,
    startedAt: r.started_at,
    reminded30At: r.reminded_30_at,
    reminded60At: r.reminded_60_at,
  }
}

/**
 * Open breaks in every household, for the scheduled reminder sender.
 * DECISION: the service role, which skips RLS, because nobody is signed in when the schedule
 * runs — ADR-0010. It reads only open breaks and writes only the two reminder marks.
 */
export const createSupabaseReminderRepository = (admin: SupabaseClient): ReminderRepository => {
  const table = () => admin.schema('aligner').from('out_breaks')
  return {
    listOpen: async (since) => {
      const { data, error } = await table()
        .select(REMINDER_COLUMNS)
        .is('ended_at', null)
        .eq('is_deleted', false)
        .is('reminded_60_at', null)
        .gt('started_at', since.toISOString())
        .eq('treatments.is_deleted', false)
      if (error) throw alignerDbError('list open breaks', error)
      return (data ?? []).map(toReminderBreak)
    },
    claim: async (breakId, level, at) => {
      const column = level === 30 ? 'reminded_30_at' : 'reminded_60_at'
      // The update only matches while the mark is empty, so of two runs only one gets a row back.
      const { data, error } = await table()
        .update({ [column]: at.toISOString() })
        .eq('id', breakId)
        .is(column, null)
        .is('reminded_60_at', null)
        .is('ended_at', null)
        .eq('is_deleted', false)
        .select('id')
      if (error) throw alignerDbError('mark reminder', error)
      return (data ?? []).length > 0
    },
  }
}
