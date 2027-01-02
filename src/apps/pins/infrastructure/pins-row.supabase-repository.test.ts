import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../../test/supabase-fake'
import { buildPlace } from '../domain/pins.builders'
import {
  createSupabasePlaceRepository,
  createSupabaseRowRepository,
  PAGE_SIZE,
} from './pins-row.supabase-repository'
import { PLACE_ROWS, WANT_ROWS } from './pins.mappers'

const WANT = { id: 'w1', ownerId: 'u1', placeId: 'p1' }
const SAVED = WANT_ROWS.fromRow(WANT)
const context = (fake: ReturnType<typeof createSupabaseFake>) => ({
  client: fake.client,
  householdId: 'h1',
  userId: 'u1',
})
const build = (answer?: FakeAnswer) => {
  const fake = createSupabaseFake(answer ? { 'pins.wants': answer } : {})
  return { rows: createSupabaseRowRepository(context(fake), WANT_ROWS), queries: fake.queries }
}

describe('createSupabaseRowRepository', () => {
  it('lists the household’s live rows, page after page', async () => {
    const full = Array.from({ length: PAGE_SIZE }, () => SAVED)
    const { rows, queries } = build((calls) => {
      const from = calls.find((call) => call.method === 'range')?.args[0]
      return { data: from === 0 ? full : [SAVED] }
    })
    expect(await rows.list()).toHaveLength(PAGE_SIZE + 1)
    expect(queries[0]?.calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
    expect(queries[0]?.calls).toContainEqual({ method: 'eq', args: ['household_id', 'h1'] })
  })

  it('finds one row, or null', async () => {
    expect(await build({ data: SAVED }).rows.findById('w1')).toEqual(WANT)
    expect(await build().rows.findById('w9')).toBeNull()
  })

  it('adds or replaces a row and gives back what was kept', async () => {
    const { rows, queries } = build({ data: SAVED })
    expect(await rows.save(WANT)).toEqual(WANT)
    expect(argsOf(queries[0], 'upsert')).toEqual([
      { ...SAVED, household_id: 'h1' },
      { onConflict: 'id' },
    ])
  })

  it('only marks a row deleted, and can bring it back', async () => {
    const { rows, queries } = build({ data: [{ id: 'w1' }] })
    await rows.softDelete('w1')
    expect(argsOf(queries[0], 'update')?.[0]).toMatchObject({ is_deleted: true, deleted_by: 'u1' })
    expect(await rows.restore('w1')).toBe(true)
    expect(await build({ data: [] }).rows.restore('w1')).toBe(false)
  })

  it('throws when the database fails', async () => {
    await expect(build({ error: { message: 'down' } }).rows.list()).rejects.toThrow('down')
  })
})

it('saves a change to a place only at the version it started from', async () => {
  const place = buildPlace({ version: 'v1' })
  const row = {
    ...PLACE_ROWS.fromRow(place),
    created_by: null,
    created_at: place.addedAt,
    updated_at: 'v2',
  }
  const fake = createSupabaseFake({ 'pins.places': { data: row } })
  const saved = await createSupabasePlaceRepository(context(fake)).saveIfSame(place)
  expect(saved?.version).toBe('v2')
  expect(fake.queries[0]?.calls).toContainEqual({ method: 'eq', args: ['updated_at', 'v1'] })
  const late = createSupabasePlaceRepository(context(createSupabaseFake()))
  expect(await late.saveIfSame(place)).toBeNull()
})
