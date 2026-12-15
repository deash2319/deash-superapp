import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../../../../test/supabase-fake'
import { getSignedInAskHistory, listHubAskSessions, openHubAskSession } from './hub-ask.queries'

const auth = vi.hoisted(() => ({ getSignedInUserId: vi.fn() }))
vi.mock('@/lib/auth/signed-in-user', () => auth)

const supabase = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => supabase)

vi.mock('@/apps/assistant-sources', () => ({ assistantSources: [] }))
vi.mock('./hub-assistant.ai', () => ({ hubAssistantAi: {} }))

const sessionRow = {
  id: 's1',
  title: 'Trays',
  message_count: 0,
  last_message_at: '2026-12-14T05:00:00.000Z',
}

const signIn = (answers: Parameters<typeof createSupabaseFake>[0]) => {
  auth.getSignedInUserId.mockResolvedValue('u1')
  const fake = createSupabaseFake({
    'core.household_members': { data: { household_id: 'h1' } },
    ...answers,
  })
  supabase.createClient.mockResolvedValue(fake.client)
  return fake
}

beforeEach(() => {
  auth.getSignedInUserId.mockReset()
  supabase.createClient.mockReset()
})

describe('getSignedInAskHistory', () => {
  it('is null when nobody is signed in', async () => {
    auth.getSignedInUserId.mockResolvedValue(null)
    expect(await getSignedInAskHistory()).toBeNull()
    expect(supabase.createClient).not.toHaveBeenCalled()
  })

  it('is null for someone in no household', async () => {
    auth.getSignedInUserId.mockResolvedValue('u1')
    supabase.createClient.mockResolvedValue(
      createSupabaseFake({ 'core.household_members': { data: null } }).client,
    )
    expect(await getSignedInAskHistory()).toBeNull()
  })
})

describe('listHubAskSessions', () => {
  it("lists the signed-in person's own chats", async () => {
    const fake = signIn({ 'core.assistant_sessions': { data: [sessionRow] } })
    expect(await listHubAskSessions()).toMatchObject([{ id: 's1', title: 'Trays' }])
    expect(fake.queries.at(-1)?.calls).toContainEqual({ method: 'eq', args: ['owner_id', 'u1'] })
  })

  it('is empty when nobody is signed in', async () => {
    auth.getSignedInUserId.mockResolvedValue(null)
    expect(await listHubAskSessions()).toEqual([])
  })
})

describe('openHubAskSession', () => {
  it('opens one of their chats', async () => {
    signIn({
      'core.assistant_sessions': { data: sessionRow },
      'core.assistant_messages': { data: [] },
    })
    expect(await openHubAskSession('s1')).toMatchObject({ ok: true, value: { messages: [] } })
  })

  it('reads as not found when nobody is signed in', async () => {
    auth.getSignedInUserId.mockResolvedValue(null)
    expect(await openHubAskSession('s1')).toEqual({ ok: false, error: 'not-found' })
  })
})
