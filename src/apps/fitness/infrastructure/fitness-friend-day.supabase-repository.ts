import { z } from 'zod'
import type { Exercise } from '../domain/fitness-exercise.entity'
import type { FriendOwner } from '../domain/fitness-friend-link.entity'
import type { CardioEntry, LiftSet, Workout } from '../domain/fitness-workout.entity'
import type { FitnessSupabase } from './fitness-rows.supabase-repository'
import { toCardioEntry, toExercise, toLiftSet, toWorkout } from './fitness.mappers'

const fail = (what: string, error: { message?: string; code?: string }) =>
  new Error(`fitness friend day: ${what} failed: ${error.message || error.code || 'unknown error'}`)

/** What a friend's card is worked out from. */
export type TrainingSince = {
  workouts: Workout[]
  sets: LiftSet[]
  cardio: CardioEntry[]
  exercises: Exercise[]
}

/**
 * One person's workouts finished since a moment, with only their own sets, cardio and lifts.
 *
 * The client may be the service role (a friend's app asks with nobody signed in, ADR-0029), so
 * the person and the household are filtered here and not left to RLS.
 */
export const listTrainingSince = async (
  client: FitnessSupabase,
  { personId, householdId }: FriendOwner,
  since: Date,
): Promise<TrainingSince> => {
  const live = (table: string) =>
    client
      .schema('fitness')
      .from(table)
      .select('*')
      .eq('household_id', householdId)
      .eq('is_deleted', false)
  const rowsIn = async <T>(
    table: string,
    column: string,
    ids: readonly string[],
    toEntity: (row: unknown) => T,
  ) => {
    if (ids.length === 0) return []
    const { data, error } = await live(table).in(column, [...new Set(ids)])
    if (error) throw fail(`read ${table}`, error)
    return (data ?? []).map(toEntity)
  }

  const { data, error } = await live('workouts')
    .eq('person_id', personId)
    .gte('started_at', since.toISOString())
  if (error) throw fail('read workouts', error)
  const workouts = (data ?? []).map(toWorkout).filter((workout) => workout.endedAt !== null)
  const workoutIds = workouts.map((workout) => workout.id)
  const [sets, cardio] = await Promise.all([
    rowsIn('lift_sets', 'workout_id', workoutIds, toLiftSet),
    rowsIn('cardio_entries', 'workout_id', workoutIds, toCardioEntry),
  ])
  const exercises = await rowsIn(
    'exercises',
    'id',
    sets.map((set) => set.exerciseId),
    toExercise,
  )
  return { workouts, sets, cardio, exercises }
}

/** A person's name in the household; empty when they have none. */
export const findPersonName = async (client: FitnessSupabase, personId: string) => {
  const { data, error } = await client
    .schema('core')
    .from('profiles')
    .select('display_name')
    .eq('id', personId)
    .eq('is_deleted', false)
    .maybeSingle()
  if (error) throw fail('read name', error)
  return data ? z.object({ display_name: z.string() }).parse(data).display_name : ''
}
