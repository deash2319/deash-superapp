import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type {
  RestAlertQueue,
  RestAlertRepository,
} from '../application/fitness-rest-alert.repository'
import type { RestAlert } from '../domain/fitness-rest-alert.entity'
import type { FitnessDbContext, FitnessSupabase } from './fitness-rows.supabase-repository'

const fail = (action: string, error: { message?: string; code?: string }) =>
  new Error(
    `fitness.rest_alerts ${action} failed: ${error.message || error.code || 'unknown error'}`,
  )

export const REST_ALERT_COLUMNS = 'id, person_id, workout_id, exercise_name, due_at'

const restAlertRowSchema = z.object({
  id: z.string(),
  person_id: z.string(),
  workout_id: z.string(),
  exercise_name: z.string(),
  due_at: z.coerce.date(),
})

export const toRestAlert = (row: unknown): RestAlert => {
  const r = restAlertRowSchema.parse(row)
  return {
    id: r.id,
    personId: r.person_id,
    workoutId: r.workout_id,
    exerciseName: r.exercise_name,
    dueAt: r.due_at,
  }
}

/** The signed-in person's rest alerts, through their own session (RLS keeps them private). */
export const createSupabaseRestAlerts = (
  client: FitnessSupabase,
  { householdId, userId, now = () => new Date() }: FitnessDbContext,
): RestAlertRepository => {
  const table = () => client.schema('fitness').from('rest_alerts')
  const cancel = async (personId: string) => {
    // DECISION: a cancelled alert is soft deleted, like every other row — ADR-0003
    const { error } = await table()
      .update({ is_deleted: true, deleted_at: now().toISOString(), deleted_by: userId })
      .eq('person_id', personId)
      .is('sent_at', null)
      .eq('is_deleted', false)
    if (error) throw fail('cancel', error)
  }
  return {
    cancel,
    replace: async (alert) => {
      await cancel(alert.personId)
      const { error } = await table().insert({
        id: alert.id,
        household_id: householdId,
        person_id: alert.personId,
        workout_id: alert.workoutId,
        exercise_name: alert.exerciseName,
        due_at: alert.dueAt.toISOString(),
      })
      if (error) throw fail('add', error)
    },
  }
}

/**
 * Pending rest alerts in every household, for the scheduled sender.
 * DECISION: the service role, which skips RLS, because nobody is signed in when the schedule
 * runs — ADR-0010. It reads only pending alerts and writes only `sent_at`.
 */
export const createSupabaseRestAlertQueue = (admin: SupabaseClient): RestAlertQueue => {
  const table = () => admin.schema('fitness').from('rest_alerts')
  return {
    listDue: async (since, now) => {
      const { data, error } = await table()
        .select(REST_ALERT_COLUMNS)
        .is('sent_at', null)
        .eq('is_deleted', false)
        .lte('due_at', now.toISOString())
        .gt('due_at', since.toISOString())
      if (error) throw fail('list due', error)
      return (data ?? []).map(toRestAlert)
    },
    claim: async (id, at) => {
      // Matches only while unsent, so of two runs only one gets a row back.
      const { data, error } = await table()
        .update({ sent_at: at.toISOString() })
        .eq('id', id)
        .is('sent_at', null)
        .eq('is_deleted', false)
        .select('id')
      if (error) throw fail('claim', error)
      return (data ?? []).length > 0
    },
  }
}
