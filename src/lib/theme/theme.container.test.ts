import { describe, expect, it } from 'vitest'
import { createSupabaseFake } from '../../../test/supabase-fake'
import { createMemoryThemeRepository } from './theme-preference.memory-repository'
import { createSupabaseThemeContainer, createThemeContainer } from './theme.container'

describe('theme containers', () => {
  it('wires loading and saving to the same choices', async () => {
    const { prefs } = createMemoryThemeRepository({ userId: 'u1' })
    const app = createThemeContainer(prefs)
    await app.save('aligner', 'light')
    expect(await app.load('aligner')).toEqual({ ok: true, value: 'light' })
  })

  it('builds the Supabase version on core.user_app_prefs', async () => {
    const fake = createSupabaseFake({ 'core.user_app_prefs': { data: null } })
    const app = createSupabaseThemeContainer({
      client: fake.client,
      householdId: 'h1',
      userId: 'u1',
    })
    expect(await app.load('aligner')).toEqual({ ok: true, value: null })
    expect(fake.queries.map((query) => query.table)).toEqual(['user_app_prefs'])
  })
})
