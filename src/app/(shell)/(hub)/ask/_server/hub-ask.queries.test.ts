import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../../../../test/supabase-fake'
import { getSignedInAskHistory, listHubAskSessions, openHubAskSession } from './hub-ask.queries'

const viewer = vi.hoisted(() => ({ getViewer: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => viewer)

const signedOut = { ok: false, error: 'signed-out' } as const
const noHousehold = { ok: false, error: 'no-household' } as const
const signedInAs = (client: unknown) =>
  ({ ok: true, value: { userId: 'u1', householdId: 'h1', client } }) as const

vi.mock('@/apps/assistant-sources', () => ({ assistantSources: [] }))
vi.mock('./hub-assistant.ai', () => ({ hubAssistantAi: {} }))

const sessionRow = {
  id: 's1',
  title: 'Trays',
  message_count: 0,
  last_message_at: '2026-12-14T05:00:00.000Z',
}

const signIn = (answers: Parameters<typeof createSupabaseFake>[0]) => {
  const fake = createSupabaseFake({
    ...answers,
  })
  viewer.getViewer.mockResolvedValue(signedInAs(fake.client))
  return fake
}

beforeEach(() => {
  viewer.getViewer.mockReset()
})

describe('getSignedInAskHistory', () => {
  it('is null when nobody is signed in', async () => {
    viewer.getViewer.mockResolvedValue(signedOut)
    expect(await getSignedInAskHistory()).toBeNull()
  })

  it('is null for someone in no household', async () => {
    viewer.getViewer.mockResolvedValue(noHousehold)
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
    viewer.getViewer.mockResolvedValue(signedOut)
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
    viewer.getViewer.mockResolvedValue(signedOut)
    expect(await openHubAskSession('s1')).toEqual({ ok: false, error: 'not-found' })
  })
})
