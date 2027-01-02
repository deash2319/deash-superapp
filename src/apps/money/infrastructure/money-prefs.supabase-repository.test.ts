import { describe, expect, it } from 'vitest'
import { createSupabaseMoneyPrefsRepository } from './money-prefs.supabase-repository'
import { fakeDb, HOUSEHOLD, ME } from './money-test-rows.fixture'

describe('Supabase Money settings', () => {
  it('adds the Money row when there is none, then updates it', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseMoneyPrefsRepository(db)
    await repository.saveTimeZone('Asia/Singapore')
    expect(rows('core.user_app_prefs')).toEqual([
      expect.objectContaining({
        household_id: HOUSEHOLD,
        app_slug: 'money',
        time_zone: 'Asia/Singapore',
      }),
    ])
    // The database fills user_id in; the fake needs it to find the row again.
    Object.assign(rows('core.user_app_prefs')[0] ?? {}, { user_id: ME })
    await repository.saveTimeZone('Europe/London')
    expect(rows('core.user_app_prefs')).toHaveLength(1)
    await repository.saveAccents({ mine: 'green' })
    // Another device changed one part: the other stays.
    expect(await repository.saveAccents({ cards: 'sky' })).toEqual({ mine: 'green', cards: 'sky' })
    await repository.saveAccents({ cards: 'teal' })
    expect(rows('core.user_app_prefs')).toHaveLength(1)
    expect(rows('core.user_app_prefs')[0]).toMatchObject({
      time_zone: 'Europe/London',
      accents: { mine: 'green' },
    })
  })

  it('updates the row a light or dark pick added at the same moment', async () => {
    const { db, rows, failNext } = fakeDb({
      'core.user_app_prefs': [],
    })
    const repository = createSupabaseMoneyPrefsRepository(db)
    failNext('insert', 'core.user_app_prefs', { message: 'duplicate key', code: '23505' })
    await repository.saveTimeZone('Asia/Singapore')
    expect(rows('core.user_app_prefs')).toEqual([])
  })

  it('throws on any other database error', async () => {
    const { db, failNext } = fakeDb()
    failNext('update', 'core.user_app_prefs')
    await expect(
      createSupabaseMoneyPrefsRepository(db).saveTimeZone('Asia/Singapore'),
    ).rejects.toThrow('save settings')
  })
})
