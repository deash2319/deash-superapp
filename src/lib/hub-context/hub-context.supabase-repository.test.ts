import { describe, expect, it } from 'vitest'
import { createSupabaseFake } from '../../../test/supabase-fake'
import { findHubMembers, findThemeChoices } from './hub-context.supabase-repository'

describe('findHubMembers', () => {
  it('returns both members with names, colours and which one is you', async () => {
    const fake = createSupabaseFake({
      'core.profiles': {
        data: [
          { id: 'them', display_name: 'Ash', colour: '#ffd3ea' },
          { id: 'me', display_name: 'Deon', colour: null },
        ],
      },
    })
    expect(await findHubMembers(fake.client, 'me')).toEqual([
      { id: 'them', name: 'Ash', colour: '#ffd3ea', isYou: false },
      { id: 'me', name: 'Deon', colour: null, isYou: true },
    ])
    expect(fake.queries[0]?.calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
  })

  it('throws when the read fails', async () => {
    const fake = createSupabaseFake({ 'core.profiles': { error: { message: 'down' } } })
    await expect(findHubMembers(fake.client, 'me')).rejects.toThrow('hub context: read members')
  })
})

describe('findThemeChoices', () => {
  it("returns each app's saved theme, only your own", async () => {
    const fake = createSupabaseFake({
      'core.user_app_prefs': {
        data: [
          { app_slug: 'aligner', theme: 'light' },
          { app_slug: 'shell', theme: 'dark' },
        ],
      },
    })
    expect(await findThemeChoices(fake.client, 'me')).toEqual({ aligner: 'light', shell: 'dark' })
    const calls = fake.queries[0]?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['user_id', 'me'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
  })

  it('reads an unknown saved value as following the phone', async () => {
    const fake = createSupabaseFake({
      'core.user_app_prefs': { data: [{ app_slug: 'money', theme: 'blue' }] },
    })
    expect(await findThemeChoices(fake.client, 'me')).toEqual({ money: 'system' })
  })

  it('throws when the read fails', async () => {
    const fake = createSupabaseFake({ 'core.user_app_prefs': { error: { message: 'down' } } })
    await expect(findThemeChoices(fake.client, 'me')).rejects.toThrow('hub context: read themes')
  })
})
