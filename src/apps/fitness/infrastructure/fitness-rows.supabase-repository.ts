import type { createClient } from '@/lib/supabase/server'
import type { FitnessRepositories } from '../application/fitness.ports'
import type { RestorableRows, RowRepository } from '../application/fitness-rows.repository'
import type { Routine } from '../domain/fitness-routine.entity'
import {
  fromBodyWeight,
  fromCardioEntry,
  fromExercise,
  fromInjury,
  fromLiftSet,
  fromRepMax,
  fromRoutine,
  fromWorkout,
  toBodyWeight,
  toCardioEntry,
  toExercise,
  toInjury,
  toLiftSet,
  toRepMax,
  toRoutine,
  toWorkout,
} from './fitness.mappers'
import { createSupabaseBodyEntries } from './fitness-body-entry.supabase-repository'
import { withPublishedBurns } from './fitness-burns.supabase-repository'

// A repository is the one place that knows where a kind of row is kept. The use cases only see
// the `RowRepository` port (list, findById, save, remove), so the same use cases run on the
// in-memory version in tests and on these Supabase versions in the live app.

/** The signed-in person's Supabase client, so every query runs under their RLS rules. */
export type FitnessSupabase = Awaited<ReturnType<typeof createClient>>

/** Who is asking: rows are written into their household and soft deletes record who did it. */
export type FitnessDbContext = { householdId: string; userId: string; now?: () => Date }

/** PostgREST returns at most 1,000 rows per request, so lists are read page by page. */
export const PAGE_SIZE = 1000

type Mapper<T> = {
  table: string
  toEntity: (row: unknown) => T
  toRow: (entity: T, householdId: string) => Record<string, unknown>
  /**
   * The table has a `person_id`: lists read only the signed-in person's rows (ADR-0013). Tables
   * without one (exercises are shared; sets and cardio hang off a workout) read the household.
   */
  isPersonal?: boolean
}

const fail = (table: string, action: string, error: { message?: string; code?: string }) =>
  new Error(`fitness.${table} ${action} failed: ${error.message || error.code || 'unknown error'}`)

/**
 * Every live (not soft-deleted) row of a table in the household, in id order, all pages; only
 * one person's rows when `personId` is given.
 */
const listRows = async (
  client: FitnessSupabase,
  table: string,
  householdId: string,
  personId?: string,
): Promise<unknown[]> => {
  const rows: unknown[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const household = client
      .schema('fitness')
      .from(table)
      .select('*')
      .eq('household_id', householdId)
      .eq('is_deleted', false)
    const { data, error } = await (personId ? household.eq('person_id', personId) : household)
      .order('id')
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw fail(table, 'list', error)
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE_SIZE) return rows
  }
}

/** One row of the household by its id, live or soft-deleted; null when there is none. */
const findRow = async (
  client: FitnessSupabase,
  table: string,
  householdId: string,
  id: string,
  isDeleted: boolean,
): Promise<unknown> => {
  const { data, error } = await client
    .schema('fitness')
    .from(table)
    .select('*')
    .eq('household_id', householdId)
    .eq('id', id)
    .eq('is_deleted', isDeleted)
    .maybeSingle()
  if (error) throw fail(table, 'find', error)
  return data
}

/** Soft delete (ADR-0003): the rows stay, marked deleted, with when and by whom. */
const softDelete = async (
  client: FitnessSupabase,
  table: string,
  ids: string[],
  { householdId, userId, now = () => new Date() }: FitnessDbContext,
) => {
  if (ids.length === 0) return
  const { error } = await client
    .schema('fitness')
    .from(table)
    .update({ is_deleted: true, deleted_at: now().toISOString(), deleted_by: userId })
    .eq('household_id', householdId)
    .in('id', ids)
  if (error) throw fail(table, 'delete', error)
}

/**
 * Adds the rows, or updates those whose id is already there ("upsert"). Columns that are left
 * out, such as `created_by`, keep their database default on a new row.
 */
const upsertRows = async (
  client: FitnessSupabase,
  table: string,
  rows: Record<string, unknown>[],
) => {
  if (rows.length === 0) return
  const { error } = await client
    .schema('fitness')
    .from(table)
    .upsert(rows, { onConflict: 'id', defaultToNull: false })
  if (error) throw fail(table, 'save', error)
}

/** One table, one kind of row: the Supabase version of `createMemoryRows`. */
export const createSupabaseRows = <T extends { id: string }>(
  client: FitnessSupabase,
  context: FitnessDbContext,
  { table, toEntity, toRow, isPersonal = false }: Mapper<T>,
): RestorableRows<T> => ({
  list: async () =>
    (
      await listRows(client, table, context.householdId, isPersonal ? context.userId : undefined)
    ).map(toEntity),
  findById: async (id) => {
    const row = await findRow(client, table, context.householdId, id, false)
    return row ? toEntity(row) : null
  },
  save: async (entity) => upsertRows(client, table, [toRow(entity, context.householdId)]),
  remove: async (id) => softDelete(client, table, [id], context),
  findDeleted: async (id) => {
    const row = await findRow(client, table, context.householdId, id, true)
    return row ? toEntity(row) : null
  },
  restore: async (id) => {
    const { error } = await client
      .schema('fitness')
      .from(table)
      .update({ is_deleted: false, deleted_at: null, deleted_by: null })
      .eq('household_id', context.householdId)
      .eq('id', id)
    if (error) throw fail(table, 'restore', error)
  },
})

const idsOf = (rows: unknown[]) => rows.map((row) => (row as { id: string }).id)

/**
 * Routines are kept in three tables: the routine, its days and each day's exercises. This
 * repository reads all three and puts them together, and on save writes all three, soft
 * deleting days and exercises that are no longer in the routine.
 */
export const createSupabaseRoutines = (
  client: FitnessSupabase,
  context: FitnessDbContext,
): RowRepository<Routine> => {
  const { householdId } = context
  const readAll = async () => {
    // Only your routines; their days and exercises are few, so those read the household.
    const [routines, days, exercises] = await Promise.all([
      listRows(client, 'routines', householdId, context.userId),
      listRows(client, 'routine_days', householdId),
      listRows(client, 'routine_exercises', householdId),
    ])
    return routines.map((routine) => toRoutine(routine, days, exercises))
  }
  const removeChildren = async (
    routineIds: string[],
    keepDays: string[],
    keepExercises: string[],
  ) => {
    const all = await readAll()
    const days = all.filter((r) => routineIds.includes(r.id)).flatMap((r) => r.days)
    const staleDays = days.map((day) => day.id).filter((id) => !keepDays.includes(id))
    const staleExercises = days
      .flatMap((day) => day.exercises.map((exercise) => exercise.id))
      .filter((id) => !keepExercises.includes(id))
    // Exercises first, so a day is never deleted while its exercises still look live.
    await softDelete(client, 'routine_exercises', staleExercises, context)
    await softDelete(client, 'routine_days', staleDays, context)
  }

  return {
    list: readAll,
    findById: async (id) => (await readAll()).find((routine) => routine.id === id) ?? null,
    save: async (routine) => {
      const rows = fromRoutine(routine, householdId)
      // Parents before children: a day must point at a saved routine, an exercise at a saved day.
      await upsertRows(client, 'routines', [rows.routine])
      await upsertRows(client, 'routine_days', rows.days)
      await upsertRows(client, 'routine_exercises', rows.exercises)
      await removeChildren([routine.id], idsOf(rows.days), idsOf(rows.exercises))
    },
    remove: async (id) => {
      await removeChildren([id], [], [])
      await softDelete(client, 'routines', [id], context)
    },
  }
}

/** Every fitness table on Supabase: the live counterpart of `createMemoryFitnessRepositories`. */
export const createSupabaseFitnessRepositories = (
  client: FitnessSupabase,
  context: FitnessDbContext,
): FitnessRepositories => ({
  exercises: createSupabaseRows(client, context, {
    table: 'exercises',
    toEntity: toExercise,
    toRow: fromExercise,
  }),
  // Finished workouts also tell Macros what they burnt (ADR-0017).
  workouts: withPublishedBurns(
    createSupabaseRows(client, context, {
      table: 'workouts',
      toEntity: toWorkout,
      toRow: fromWorkout,
      isPersonal: true,
    }),
    client,
    context,
  ),
  liftSets: createSupabaseRows(client, context, {
    table: 'lift_sets',
    toEntity: toLiftSet,
    toRow: fromLiftSet,
  }),
  cardioEntries: createSupabaseRows(client, context, {
    table: 'cardio_entries',
    toEntity: toCardioEntry,
    toRow: fromCardioEntry,
  }),
  routines: createSupabaseRoutines(client, context),
  repMaxes: createSupabaseRows(client, context, {
    table: 'rep_maxes',
    toEntity: toRepMax,
    toRow: fromRepMax,
    isPersonal: true,
  }),
  injuries: createSupabaseRows(client, context, {
    table: 'injuries',
    toEntity: toInjury,
    toRow: fromInjury,
    isPersonal: true,
  }),
  bodyWeights: createSupabaseRows(client, context, {
    table: 'body_weights',
    toEntity: toBodyWeight,
    toRow: fromBodyWeight,
    isPersonal: true,
  }),
  bodyEntries: createSupabaseBodyEntries(client, context),
})
