import { describe, expect, it } from 'vitest'
import { getOverview } from '../application/fitness-get-overview.use-case'
import { createMemoryFitnessRepositories } from '../application/fitness-rows.memory-repository'
import type { FitnessRepositories } from '../application/fitness.ports'
import type { Routine } from '../domain/fitness-routine.entity'
import { createFitnessMocks, MOCK_PERSON_ID } from './fitness.mocks'
import {
  createSupabaseFitnessRepositories,
  createSupabaseRoutines,
  createSupabaseRows,
  PAGE_SIZE,
  type FitnessSupabase,
} from './fitness-rows.supabase-repository'
import { fromBodyWeight, toBodyWeight } from './fitness.mappers'

type Row = Record<string, unknown>
type Filter = (row: Row) => boolean

/**
 * A tiny stand-in for the Supabase query builder: tables are arrays in memory and only the
 * calls the repositories make are supported. Enough to check what they ask for and write.
 */
const createFakeSupabase = (seed: Record<string, Row[]> = {}) => {
  const tables = new Map(Object.entries(seed).map(([name, rows]) => [name, [...rows]]))
  const rowsOf = (name: string) => tables.get(name) ?? tables.set(name, []).get(name) ?? []
  const requests: { table: string; op: string; range?: [number, number] }[] = []
  let failOn: string | null = null

  const builder = (table: string) => {
    const filters: Filter[] = []
    let op: 'select' | 'upsert' | 'update' = 'select'
    let payload: Row | Row[] = {}
    let range: [number, number] | null = null
    let limit = Infinity
    let single = false

    const run = () => {
      requests.push({ table, op, ...(range ? { range } : {}) })
      if (failOn === table) return { data: null, error: { message: 'boom' } }
      const rows = rowsOf(table)
      if (op === 'upsert') {
        for (const value of payload as Row[]) {
          const index = rows.findIndex((row) => row.id === value.id)
          if (index >= 0) rows[index] = { ...rows[index], ...value }
          else rows.push({ is_deleted: false, created_by: 'auth.uid()', ...value })
        }
        return { data: null, error: null }
      }
      const matching = rows.filter((row) => filters.every((keep) => keep(row)))
      if (op === 'update') {
        matching.forEach((row) => Object.assign(row, payload))
        return { data: null, error: null }
      }
      const sorted = [...matching].sort((a, b) => String(a.id).localeCompare(String(b.id)))
      const page = (range ? sorted.slice(range[0], range[1] + 1) : sorted).slice(0, limit)
      return { data: single ? (page[0] ?? null) : page, error: null }
    }

    const query = {
      select: () => query,
      eq: (column: string, value: unknown) => {
        filters.push((row) => row[column] === value)
        return query
      },
      in: (column: string, values: unknown[]) => {
        filters.push((row) => values.includes(row[column]))
        return query
      },
      order: () => query,
      range: (from: number, to: number) => {
        range = [from, to]
        return query
      },
      limit: (count: number) => {
        limit = count
        return query
      },
      maybeSingle: () => {
        single = true
        return query
      },
      upsert: (values: Row[], options: { onConflict: string; defaultToNull: boolean }) => {
        expect(options).toEqual({ onConflict: 'id', defaultToNull: false })
        op = 'upsert'
        payload = values
        return query
      },
      update: (values: Row) => {
        op = 'update'
        payload = values
        return query
      },
      then: <T>(resolve: (value: ReturnType<typeof run>) => T) =>
        Promise.resolve(run()).then(resolve),
    }
    return query
  }

  const client = {
    schema: (schema: string) => ({ from: (table: string) => builder(`${schema}.${table}`) }),
  } as unknown as FitnessSupabase

  return {
    client,
    requests,
    rows: (table: string) => rowsOf(table),
    failOn: (table: string | null) => {
      failOn = table
    },
  }
}

const NOW = new Date(2026, 11, 12, 18, 30)
const DELETED_AT = new Date('2026-12-14T08:00:00Z')
const CONTEXT = { householdId: 'house-1', userId: 'user-1', now: () => DELETED_AT }
const bodyWeights = (client: FitnessSupabase, context = CONTEXT) =>
  createSupabaseRows(client, context, {
    table: 'body_weights',
    toEntity: toBodyWeight,
    toRow: fromBodyWeight,
  })
const WEIGHT = { id: 'w1', personId: 'user-1', measuredOn: '2026-12-01', weightKg: 72.5 }

describe('createSupabaseRows', () => {
  it('saves a row into the household and reads it back', async () => {
    const db = createFakeSupabase()
    const repo = bodyWeights(db.client)
    await repo.save(WEIGHT)
    expect(db.rows('fitness.body_weights')[0]).toMatchObject({
      id: 'w1',
      household_id: 'house-1',
      person_id: 'user-1',
      weight_kg: 72.5,
    })
    expect(await repo.list()).toEqual([WEIGHT])
    expect(await repo.findById('w1')).toEqual(WEIGHT)
  })

  it('finds a deleted row and brings it back', async () => {
    const db = createFakeSupabase()
    const repo = bodyWeights(db.client)
    await repo.save(WEIGHT)
    expect(await repo.findDeleted('w1')).toBeNull()
    await repo.remove('w1')
    expect(await repo.findDeleted('w1')).toEqual(WEIGHT)
    await repo.restore('w1')
    expect(await repo.findById('w1')).toEqual(WEIGHT)
    expect(db.rows('fitness.body_weights')[0]).toMatchObject({
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
    })
  })

  it('replaces a row with the same id instead of adding a second one', async () => {
    const db = createFakeSupabase()
    const repo = bodyWeights(db.client)
    await repo.save(WEIGHT)
    await repo.save({ ...WEIGHT, weightKg: 71 })
    expect(await repo.list()).toEqual([{ ...WEIGHT, weightKg: 71 }])
  })

  it('only reads its own household', async () => {
    const db = createFakeSupabase()
    await bodyWeights(db.client, { ...CONTEXT, householdId: 'house-2' }).save(WEIGHT)
    const repo = bodyWeights(db.client)
    expect(await repo.list()).toEqual([])
    expect(await repo.findById('w1')).toBeNull()
  })

  it('soft deletes: the row stays, marked with when and by whom, and reads skip it', async () => {
    const db = createFakeSupabase()
    const repo = bodyWeights(db.client)
    await repo.save(WEIGHT)
    await repo.remove('w1')
    expect(db.rows('fitness.body_weights')).toEqual([
      expect.objectContaining({
        id: 'w1',
        is_deleted: true,
        deleted_at: DELETED_AT.toISOString(),
        deleted_by: 'user-1',
      }),
    ])
    expect(await repo.list()).toEqual([])
    expect(await repo.findById('w1')).toBeNull()
  })

  it('reads every page when there are more rows than one request returns', async () => {
    const rows = Array.from({ length: PAGE_SIZE + 5 }, (_, index) => ({
      id: `w${String(index).padStart(5, '0')}`,
      household_id: 'house-1',
      person_id: 'user-1',
      measured_on: '2026-12-01',
      weight_kg: 70,
      is_deleted: false,
    }))
    const db = createFakeSupabase({ 'fitness.body_weights': rows })
    expect(await bodyWeights(db.client).list()).toHaveLength(PAGE_SIZE + 5)
    expect(db.requests.map((request) => request.range)).toEqual([
      [0, PAGE_SIZE - 1],
      [PAGE_SIZE, 2 * PAGE_SIZE - 1],
    ])
  })

  it('throws when Supabase answers with an error, naming the table', async () => {
    const db = createFakeSupabase()
    db.failOn('fitness.body_weights')
    await expect(bodyWeights(db.client).list()).rejects.toThrow(/body_weights list failed: boom/)
    await expect(bodyWeights(db.client).save(WEIGHT)).rejects.toThrow(/save failed/)
  })
})

describe('createSupabaseRoutines', () => {
  const [sample] = createFitnessMocks(NOW).routines ?? []
  if (!sample) throw new Error('no sample routine')
  const routine: Routine = { ...sample, personId: 'user-1' }

  it('writes a routine to its three tables and reads it back whole', async () => {
    const db = createFakeSupabase()
    const repo = createSupabaseRoutines(db.client, CONTEXT)
    await repo.save(routine)
    expect(db.rows('fitness.routines')).toHaveLength(1)
    expect(db.rows('fitness.routine_days')).toHaveLength(routine.days.length)
    expect(await repo.list()).toEqual([routine])
    expect(await repo.findById(routine.id)).toEqual(routine)
  })

  it("reads only your routines, not your partner's", async () => {
    const db = createFakeSupabase()
    await createSupabaseRoutines(db.client, CONTEXT).save({ ...routine, personId: 'partner' })
    expect(await createSupabaseRoutines(db.client, CONTEXT).list()).toEqual([])
  })

  it('soft deletes days and exercises that were taken out of the routine', async () => {
    const db = createFakeSupabase()
    const repo = createSupabaseRoutines(db.client, CONTEXT)
    await repo.save(routine)
    const [first] = routine.days
    if (!first) throw new Error('no day')
    const shorter = { ...routine, days: [{ ...first, exercises: first.exercises.slice(0, 1) }] }
    await repo.save(shorter)

    expect(await repo.findById(routine.id)).toEqual(shorter)
    const deletedDays = db.rows('fitness.routine_days').filter((row) => row.is_deleted)
    expect(deletedDays).toHaveLength(routine.days.length - 1)
    expect(deletedDays[0]).toMatchObject({ deleted_by: 'user-1' })
  })

  it('deletes a routine with its days and exercises', async () => {
    const db = createFakeSupabase()
    const repo = createSupabaseRoutines(db.client, CONTEXT)
    await repo.save(routine)
    await repo.remove(routine.id)
    expect(await repo.list()).toEqual([])
    const tables = ['routines', 'routine_days', 'routine_exercises'].map((t) => `fitness.${t}`)
    for (const table of tables) {
      expect(db.rows(table).every((row) => row.is_deleted === true)).toBe(true)
    }
  })
})

describe('createSupabaseFitnessRepositories', () => {
  it('opening reads only your own rows', async () => {
    const own = { household_id: 'house-1', is_deleted: false }
    const db = createFakeSupabase({
      'fitness.body_weights': [
        { ...own, id: 'b1', person_id: 'user-1', measured_on: '2026-12-01', weight_kg: 72 },
        { ...own, id: 'b2', person_id: 'partner', measured_on: '2026-12-01', weight_kg: 55 },
      ],
      'fitness.injuries': [
        {
          ...own,
          id: 'i1',
          person_id: 'partner',
          area: 'knee',
          note: null,
          started_on: '2026-12-01',
          ended_on: null,
        },
      ],
    })
    const live = createSupabaseFitnessRepositories(db.client, CONTEXT)
    expect((await live.bodyWeights.list()).map((weight) => weight.id)).toEqual(['b1'])
    expect(await live.injuries.list()).toEqual([])
  })

  it('gives the use cases the same answers as the in-memory repositories', async () => {
    const mocks = createFitnessMocks(NOW)
    const db = createFakeSupabase()
    const live = createSupabaseFitnessRepositories(db.client, {
      ...CONTEXT,
      userId: MOCK_PERSON_ID,
    })
    // Save every sample row through the Supabase repositories, as the app would.
    // Check-ins save through a database function, which pgTAP covers.
    for (const [key, rows] of Object.entries(mocks).filter(([one]) => one !== 'bodyEntries')) {
      const repo = live[key as keyof typeof live] as { save: (row: unknown) => Promise<void> }
      for (const row of rows ?? []) await repo.save(row)
    }
    const overviewOf = async (repositories: FitnessRepositories) => {
      const overview = await getOverview({
        ...repositories,
        personId: MOCK_PERSON_ID,
        newId: () => 'unused',
        now: () => NOW,
      })()
      // The database returns rows in id order and memory in the order they were added.
      return Object.fromEntries(
        Object.entries(overview).map(([key, value]) => [
          key,
          Array.isArray(value)
            ? [...value].sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id))
            : value,
        ]),
      )
    }
    const fromDb = await overviewOf(live)
    const fromMemory = await overviewOf(
      createMemoryFitnessRepositories({ ...mocks, bodyEntries: [] }),
    )
    expect(fromDb).toEqual(fromMemory)
  })
})
