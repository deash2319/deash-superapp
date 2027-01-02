import { expect, it, vi } from 'vitest'
import { exerciseFromLibrary } from '../domain/fitness-exercise.entity'
import { findPersonName, listTrainingSince } from './fitness-friend-day.supabase-repository'
import type { FitnessSupabase } from './fitness-rows.supabase-repository'
import { fromExercise } from './fitness.mappers'

const OWNER = { personId: 'p1', householdId: 'h1' }
const SINCE = new Date('2027-01-01T00:00:00Z')

const setup = (tables: Record<string, unknown[]>, error: { message: string } | null = null) => {
  const asked: { table: string; filters: unknown[][] }[] = []
  const from = (table: string) => {
    const filters: unknown[][] = []
    asked.push({ table, filters })
    const answer = { data: error ? null : (tables[table] ?? []), error }
    const filter =
      (kind: string) =>
      (...args: unknown[]) => {
        filters.push([kind, ...args])
        return query
      }
    const query = {
      select: () => query,
      eq: filter('eq'),
      gte: filter('gte'),
      in: filter('in'),
      maybeSingle: async () => ({ data: answer.data?.[0] ?? null, error }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(answer).then(resolve),
    }
    return query
  }
  return { client: { schema: vi.fn(() => ({ from })) } as unknown as FitnessSupabase, asked }
}

const workoutRow = {
  id: 'w1',
  person_id: 'p1',
  kind: 'lift',
  name: 'Push day',
  routine_day_id: null,
  started_at: '2027-01-02T10:00:00Z',
  ended_at: '2027-01-02T11:00:00Z',
  note: '',
  calories_kcal: null,
  calories_source: null,
}
const setRow = {
  id: 's1',
  workout_id: 'w1',
  exercise_id: 'e1',
  set_no: 1,
  reps: 8,
  weight_kg: 60,
  done_at: '2027-01-02T10:10:00Z',
}

it('reads one person’s finished workouts, and only the sets and lifts of those', async () => {
  const { client, asked } = setup({
    workouts: [workoutRow, { ...workoutRow, id: 'open', ended_at: null }],
    lift_sets: [setRow],
    exercises: [fromExercise(exerciseFromLibrary('bench_press', 'e1'), 'h1')],
  })
  const day = await listTrainingSince(client, OWNER, SINCE)
  expect(day.workouts.map(({ id }) => id)).toEqual(['w1'])
  expect(day.sets).toHaveLength(1)
  expect(day.exercises[0]?.libraryKey).toBe('bench_press')
  // With the service role nothing else narrows these, so every read names the household.
  for (const { filters } of asked) {
    expect(filters).toContainEqual(['eq', 'household_id', 'h1'])
    expect(filters).toContainEqual(['eq', 'is_deleted', false])
  }
  expect(asked[0]?.filters).toContainEqual(['eq', 'person_id', 'p1'])
  expect(asked[0]?.filters).toContainEqual(['gte', 'started_at', SINCE.toISOString()])
  expect(asked[1]?.filters).toContainEqual(['in', 'workout_id', ['w1']])
})

it('asks for nothing more on a day without workouts', async () => {
  const { client, asked } = setup({})
  expect(await listTrainingSince(client, OWNER, SINCE)).toEqual({
    workouts: [],
    sets: [],
    cardio: [],
    exercises: [],
  })
  expect(asked.map(({ table }) => table)).toEqual(['workouts'])
})

it('reads a name, or none', async () => {
  const named = setup({ profiles: [{ display_name: 'Deon' }] })
  expect(await findPersonName(named.client, 'p1')).toBe('Deon')
  expect(named.asked[0]?.filters).toContainEqual(['eq', 'id', 'p1'])
  expect(await findPersonName(setup({}).client, 'p1')).toBe('')
})

it('throws when the database does', async () => {
  const { client } = setup({}, { message: 'down' })
  await expect(listTrainingSince(client, OWNER, SINCE)).rejects.toThrow('workouts failed: down')
  await expect(findPersonName(client, 'p1')).rejects.toThrow('name failed: down')
})
