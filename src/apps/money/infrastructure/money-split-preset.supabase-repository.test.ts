import { describe, expect, it } from 'vitest'
import { createSupabaseSplitPresetRepository } from './money-split-preset.supabase-repository'
import { fakeDb, HOUSEHOLD, live, ME, PARTNER } from './money-test-rows.fixture'

const TABLE = 'money.split_presets'
const stop = { id: 's1', personId: PARTNER, percent: 62.5 }

describe('Supabase split stops', () => {
  it('saves a stop for the household, and reads it back', async () => {
    const { db, rows } = fakeDb()
    const presets = createSupabaseSplitPresetRepository(db)
    await presets.save(stop)
    expect(rows(TABLE)).toEqual([
      expect.objectContaining({ household_id: HOUSEHOLD, person_id: PARTNER, created_by: ME }),
    ])
    expect(await presets.list()).toEqual([stop])
    await presets.save({ ...stop, percent: 60 })
    expect(await presets.list()).toEqual([{ ...stop, percent: 60 }])
  })

  it('reads a percent that arrives as text', async () => {
    const { db } = fakeDb({ [TABLE]: [{ ...live, id: 's1', person_id: ME, percent: '35.00' }] })
    expect(await createSupabaseSplitPresetRepository(db).list()).toEqual([
      { id: 's1', personId: ME, percent: 35 },
    ])
  })

  it('soft-deletes, and still says there were stops once', async () => {
    const { db, rows } = fakeDb()
    const presets = createSupabaseSplitPresetRepository(db)
    expect(await presets.everMade()).toBe(false)
    await presets.save(stop)
    await presets.softDelete('s1')
    expect(rows(TABLE)[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
    expect(await presets.list()).toEqual([])
    expect(await presets.everMade()).toBe(true)
  })
})
