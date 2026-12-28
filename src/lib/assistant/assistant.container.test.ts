import { describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../test/supabase-fake'
import type { Ask } from './assistant-ask-in-session.use-case'
import { PROMPT_VERSION } from './assistant-prompts'
import { createMemoryAssistantHistoryRepository } from './assistant-session.memory-repository'
import {
  createAssistantHistoryContainer,
  createSupabaseAssistantHistoryContainer,
} from './assistant.container'

const context = { now: new Date('2026-12-14T05:00:00.000Z'), timeZone: 'UTC' }

const ask = vi.fn<Ask>(async () => ({
  result: { ok: true, value: { text: 'Tray 5.', looked: [] } },
  trace: {
    plannedReads: [],
    usedReads: [],
    readResults: [],
    failedStep: null,
    errorDetail: null,
    planMs: null,
    readsMs: null,
    answerMs: 5,
    totalMs: 5,
  },
}))

describe('createAssistantHistoryContainer', () => {
  it('runs every use case on the same chats, recording the prompt version', async () => {
    const history = createMemoryAssistantHistoryRepository()
    const app = createAssistantHistoryContainer(history, ask)

    const asked = await app.ask({ question: 'Which tray?', context })
    if (!asked.ok) throw new Error('expected a chat')
    const { sessionId } = asked.value

    expect(await app.list()).toMatchObject([{ id: sessionId, messageCount: 2 }])
    expect(await app.open(sessionId)).toMatchObject({ ok: true })
    expect(await app.rename(sessionId, 'Trays')).toEqual({ ok: true, value: undefined })
    expect(await app.remove(sessionId)).toEqual({ ok: true, value: undefined })
    expect(await app.list()).toEqual([])
    expect(await app.restore(sessionId)).toEqual({ ok: true, value: undefined })
    expect(history.runs()[0]?.promptVersion).toBe(PROMPT_VERSION)
  })
})

describe('createSupabaseAssistantHistoryContainer', () => {
  it("reads the person's chats from core.assistant_sessions", async () => {
    const fake = createSupabaseFake({ 'core.assistant_sessions': { data: [] } })
    const app = createSupabaseAssistantHistoryContainer(
      { client: fake.client, householdId: 'h1', userId: 'u1' },
      ask,
    )
    expect(await app.list()).toEqual([])
    expect(fake.queries[0]).toMatchObject({ schema: 'core', table: 'assistant_sessions' })
  })
})
