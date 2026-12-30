import type { RestorableRows } from '../application/fitness-rows.repository'
import type { Workout } from '../domain/fitness-workout.entity'
import type { FitnessDbContext, FitnessSupabase } from './fitness-rows.supabase-repository'

const APP_SLUG = 'fitness'

const fail = (action: string, error: { message?: string; code?: string }) =>
  new Error(
    `core.activity_burns ${action} failed: ${error.message || error.code || 'unknown error'}`,
  )

/** A finished workout with calories becomes a burn; anything else has none. */
export const burnOf = (workout: Workout) =>
  workout.endedAt && workout.calories
    ? { burnedAt: workout.endedAt, kcal: workout.calories.kcal }
    : null

/**
 * The workouts repository, also telling Macros what each finished workout burnt: on every save
 * it writes (or takes back) the workout's row in `core.activity_burns`, keyed by the workout's
 * id. Apps never import each other, so `core` is the hand-over (ADR-0017). A burn that fails to
 * write is logged, not thrown: the workout itself is saved, and the next save writes it again.
 */
export const withPublishedBurns = (
  workouts: RestorableRows<Workout>,
  client: FitnessSupabase,
  { householdId, userId, now = () => new Date() }: FitnessDbContext,
): RestorableRows<Workout> => {
  const table = () => client.schema('core').from('activity_burns')

  const withdraw = async (workoutId: string) => {
    const { error } = await table()
      .update({ is_deleted: true, deleted_at: now().toISOString(), deleted_by: userId })
      .eq('id', workoutId)
      .eq('is_deleted', false)
    if (error) console.error(fail('withdraw', error).message)
  }

  const publish = async (workout: Workout) => {
    const burn = burnOf(workout)
    if (!burn) return withdraw(workout.id)
    const { error } = await table().upsert(
      [
        {
          id: workout.id,
          household_id: householdId,
          person_id: workout.personId,
          app_slug: APP_SLUG,
          burned_at: burn.burnedAt.toISOString(),
          kcal: burn.kcal,
          // Writing it again brings back a burn taken back earlier.
          is_deleted: false,
          deleted_at: null,
          deleted_by: null,
        },
      ],
      { onConflict: 'id', defaultToNull: false },
    )
    if (error) console.error(fail('publish', error).message)
  }

  return {
    ...workouts,
    save: async (workout) => {
      await workouts.save(workout)
      await publish(workout)
    },
    remove: async (id) => {
      await workouts.remove(id)
      await withdraw(id)
    },
    restore: async (id) => {
      await workouts.restore(id)
      const workout = await workouts.findById(id)
      if (workout) await publish(workout)
    },
  }
}
