import { describe, expect, it } from 'vitest'
import { DEFAULT_VIEW_SETTINGS } from '../domain/calendar-view-settings.entity'
import { argsOf, createCalendarSupabaseFake } from './calendar-supabase.fake'
import { createSupabaseViewSettingsRepository } from './calendar-view-settings.supabase-repository'

const setUp = (rows: unknown[]) => {
  const fake = createCalendarSupabaseFake({ 'core.user_app_prefs': { data: rows } })
  const settings = createSupabaseViewSettingsRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { ...fake, settings }
}

describe('view settings in Supabase', () => {
  it('reads the person’s own', async () => {
    const { settings } = setUp([{ laptop_layout: 'phone', shows_free_evenings: true }])
    expect(await settings.load()).toEqual({ laptopLayout: 'phone', showsFreeEvenings: true })
  })

  it('gives the defaults to someone with no row yet', async () => {
    expect(await setUp([]).settings.load()).toEqual(DEFAULT_VIEW_SETTINGS)
  })

  it('writes only what changed', async () => {
    const { settings, queries } = setUp([{ id: 'p1' }])
    await settings.save({ laptopLayout: 'phone' })
    await settings.save({ showsFreeEvenings: false })
    expect(argsOf(queries[0], 'update')).toEqual([{ laptop_layout: 'phone' }])
    expect(argsOf(queries[1], 'update')).toEqual([{ shows_free_evenings: false }])
  })
})
