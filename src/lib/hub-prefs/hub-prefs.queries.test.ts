import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake, type FakeAnswer } from '../../../test/supabase-fake'
import { saveHubLook, saveHubWidgets } from './hub-prefs.actions'
import { DEFAULT_HUB_PREFS } from './hub-prefs.entity'
import { getHubPrefs } from './hub-prefs.queries'

const viewer = vi.hoisted(() => ({ getViewer: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => viewer)

const signIn = (answer: FakeAnswer) => {
  const fake = createSupabaseFake({ 'core.hub_prefs': answer })
  viewer.getViewer.mockResolvedValue({
    ok: true,
    value: { userId: 'u1', householdId: 'h1', client: fake.client },
  })
  return fake
}

beforeEach(() => viewer.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' }))

describe('getHubPrefs', () => {
  it('is null when nobody is signed in', async () => {
    expect(await getHubPrefs()).toBeNull()
  })

  it('gives the defaults to someone with no row', async () => {
    signIn({ data: null })
    expect(await getHubPrefs()).toEqual(DEFAULT_HUB_PREFS)
  })

  it('never stops the hub from opening', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    signIn({ error: { message: 'down' } })
    expect(await getHubPrefs()).toBeNull()
    expect(log).toHaveBeenCalled()
  })
})

describe('saveHubLook', () => {
  it('checks what it was sent before looking at who sent it', async () => {
    expect(await saveHubLook({ laptopStyle: 'neon' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await saveHubLook({ laptopStyle: 'glass' })).toEqual({ ok: false, error: 'signed-out' })
  })

  it('saves for the person signed in', async () => {
    const fake = signIn((calls) =>
      calls.some((call) => call.method === 'select') ? { data: null } : {},
    )
    expect(await saveHubLook({ laptopStyle: 'glass' })).toEqual({ ok: true, value: null })
    const insert = fake.queries.at(-1)?.calls.find((call) => call.method === 'insert')
    expect(insert?.args[0]).toEqual({ household_id: 'h1', laptop_style: 'glass' })
  })
})

describe('saveHubWidgets', () => {
  it('checks the screen and the list, then who is asking', async () => {
    const list = [{ id: 'hub.ask', size: 'full' }]
    expect(await saveHubWidgets('watch', list)).toEqual({ ok: false, error: 'invalid-input' })
    expect(await saveHubWidgets('phone', 'hub.ask')).toEqual({ ok: false, error: 'invalid-input' })
    expect(await saveHubWidgets('phone', list)).toEqual({ ok: false, error: 'signed-out' })
  })

  it('goes back to the starting page with null', async () => {
    const fake = signIn((calls) =>
      calls.some((call) => call.method === 'select') ? { data: { id: 'p1' } } : {},
    )
    expect(await saveHubWidgets('phone', null)).toEqual({ ok: true, value: null })
    const update = fake.queries.at(-1)?.calls.find((call) => call.method === 'update')
    expect(update?.args[0]).toEqual({ phone_widgets: null })
  })
})
