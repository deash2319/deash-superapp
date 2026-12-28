import { beforeEach, describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake } from '../../../test/supabase-fake'
import { saveMoodToday } from './mood.actions'
import { loadMoodsToday } from './mood.queries'

const mocks = vi.hoisted(() => ({ getViewer: vi.fn(), getHubContext: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: mocks.getViewer }))
vi.mock('@/lib/hub-context/hub-context.queries', () => ({ getHubContext: mocks.getHubContext }))
vi.mock('@/lib/hub-widgets/hub-widget-day', () => ({
  getWidgetDay: async () => ({ now: new Date(), timeZone: 'Asia/Singapore', today: '2026-12-28' }),
}))

const signIn = (data: unknown[]) => {
  const fake = createSupabaseFake({ 'core.moods': { data } })
  mocks.getViewer.mockResolvedValue({
    ok: true,
    value: { userId: 'me', householdId: 'h1', client: fake.client },
  })
  return fake
}

beforeEach(() => {
  mocks.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' })
  mocks.getHubContext.mockResolvedValue({ members: [{ id: 'me' }, { id: 'them', name: 'Alex' }] })
})

describe('loadMoodsToday', () => {
  it('tells your face from the other person’s', async () => {
    signIn([{ user_id: 'them', mood: 2 }])
    expect(await loadMoodsToday()).toEqual({ own: null, other: { name: 'Alex', mood: 2 } })
  })

  it('has nobody else in a household of one', async () => {
    signIn([{ user_id: 'me', mood: 5 }])
    mocks.getHubContext.mockResolvedValue({ members: [{ id: 'me' }] })
    expect(await loadMoodsToday()).toEqual({ own: 5, other: null })
  })

  it('throws when nobody is signed in, for the page to say so', async () => {
    await expect(loadMoodsToday()).rejects.toThrow('signed-out')
  })
})

describe('saveMoodToday', () => {
  it('checks the face, then who is asking', async () => {
    expect(await saveMoodToday(9)).toEqual({ ok: false, error: 'invalid-input' })
    expect(await saveMoodToday(3)).toEqual({ ok: false, error: 'signed-out' })
  })

  it('saves on the person’s own day', async () => {
    const fake = signIn([])
    expect(await saveMoodToday(3)).toEqual({ ok: true, value: null })
    expect(argsOf(fake.queries.at(-1), 'insert')).toEqual([
      { household_id: 'h1', mood_on: '2026-12-28', mood: 3 },
    ])
  })
})
