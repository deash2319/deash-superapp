import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../test/supabase-fake'
import type { RunDraft } from './assistant-session.repository'
import {
  createSupabaseAssistantHistoryRepository,
  findAssistantHouseholdId,
} from './assistant-session.supabase-repository'

const sessionRow = {
  id: 's1',
  title: 'Trays',
  message_count: 2,
  last_message_at: '2026-12-14T05:00:00.000Z',
}
const session = {
  id: 's1',
  title: 'Trays',
  messageCount: 2,
  lastMessageAt: new Date('2026-12-14T05:00:00.000Z'),
}
const messageRow = {
  id: 'q1',
  position: 1,
  role: 'user',
  body: 'Which tray?',
  reply_to_id: null,
  looked: [],
  created_at: '2026-12-14T05:00:00.000Z',
}

const failedRun: RunDraft = {
  sessionId: 's1',
  questionId: 'q1',
  answerId: null,
  status: 'rate-limited',
  promptVersion: '2026-12-14',
  trace: {
    plannedReads: [],
    usedReads: [],
    readResults: [],
    failedStep: 'plan',
    errorDetail: 'rate-limited: 429',
    planMs: 120,
    readsMs: null,
    answerMs: null,
    totalMs: 125,
  },
}

const setup = (answers: Record<string, FakeAnswer> = {}) => {
  const fake = createSupabaseFake(answers)
  const repository = createSupabaseAssistantHistoryRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  const query = (table: string) => fake.queries.find((q) => q.table === table)
  return { fake, repository, query }
}

describe('Supabase assistant history repository', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-14T06:00:00.000Z') })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("lists the person's own live chats, most recently used first", async () => {
    const { repository, query } = setup({ 'core.assistant_sessions': { data: [sessionRow] } })
    expect(await repository.listSessions(50)).toEqual([session])
    const calls = query('assistant_sessions')?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['owner_id', 'u1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
    expect(argsOf(query('assistant_sessions'), 'order')).toEqual([
      'last_message_at',
      { ascending: false },
    ])
    expect(argsOf(query('assistant_sessions'), 'limit')).toEqual([50])
  })

  it('finds one live chat, or null', async () => {
    expect(
      await setup({ 'core.assistant_sessions': { data: sessionRow } }).repository.findSession('s1'),
    ).toEqual(session)
    expect(
      await setup({ 'core.assistant_sessions': { data: null } }).repository.findSession('x'),
    ).toBeNull()
  })

  it("lists a chat's messages in order", async () => {
    const { repository, query } = setup({ 'core.assistant_messages': { data: [messageRow] } })
    const [message] = await repository.listMessages('s1')
    expect(message?.text).toBe('Which tray?')
    expect(query('assistant_messages')?.calls).toContainEqual({
      method: 'eq',
      args: ['session_id', 's1'],
    })
    expect(argsOf(query('assistant_messages'), 'order')).toEqual(['position'])
  })

  it('starts a chat in the household and returns it', async () => {
    const { repository, query } = setup({ 'core.assistant_sessions': { data: sessionRow } })
    expect(await repository.addSession({ title: 'Trays', timeZone: 'UTC' })).toEqual(session)
    expect(argsOf(query('assistant_sessions'), 'insert')?.[0]).toMatchObject({
      household_id: 'h1',
      title: 'Trays',
    })
  })

  it('saves a message and returns it as saved', async () => {
    const { repository, query } = setup({ 'core.assistant_messages': { data: messageRow } })
    const saved = await repository.addMessage({
      sessionId: 's1',
      position: 1,
      role: 'user',
      text: 'Which tray?',
      replyToId: null,
      looked: [],
    })
    expect(saved.id).toBe('q1')
    expect(argsOf(query('assistant_messages'), 'insert')?.[0]).toMatchObject({
      session_id: 's1',
      body: 'Which tray?',
    })
  })

  it('saves an attempt', async () => {
    const { repository, query } = setup()
    await repository.addRun(failedRun)
    expect(argsOf(query('assistant_runs'), 'insert')?.[0]).toMatchObject({
      status: 'rate-limited',
      failed_step: 'plan',
    })
  })

  it('renames a live chat and says whether it was there', async () => {
    const found = setup({ 'core.assistant_sessions': { data: [{ id: 's1' }] } })
    expect(await found.repository.renameSession('s1', 'Aligner')).toBe(true)
    expect(argsOf(found.query('assistant_sessions'), 'update')).toEqual([
      { title: 'Aligner', title_source: 'person' },
    ])
    const missing = setup({ 'core.assistant_sessions': { data: [] } })
    expect(await missing.repository.renameSession('x', 'Aligner')).toBe(false)
  })

  it('soft deletes a chat, and brings back only a deleted one', async () => {
    const deleting = setup({ 'core.assistant_sessions': { data: [{ id: 's1' }] } })
    expect(await deleting.repository.setSessionDeleted('s1', true)).toBe(true)
    expect(argsOf(deleting.query('assistant_sessions'), 'update')).toEqual([
      { is_deleted: true, deleted_at: '2026-12-14T06:00:00.000Z', deleted_by: 'u1' },
    ])
    expect(deleting.query('assistant_sessions')?.calls).toContainEqual({
      method: 'eq',
      args: ['is_deleted', false],
    })
    expect(deleting.query('assistant_sessions')?.calls.map((c) => c.method)).not.toContain('delete')

    const restoring = setup({ 'core.assistant_sessions': { data: [] } })
    expect(await restoring.repository.setSessionDeleted('s1', false)).toBe(false)
    expect(restoring.query('assistant_sessions')?.calls).toContainEqual({
      method: 'eq',
      args: ['is_deleted', true],
    })
  })

  it.each([
    ['listSessions', (r: ReturnType<typeof setup>['repository']) => r.listSessions(5)],
    ['findSession', (r: ReturnType<typeof setup>['repository']) => r.findSession('s1')],
    ['listMessages', (r: ReturnType<typeof setup>['repository']) => r.listMessages('s1')],
    ['renameSession', (r: ReturnType<typeof setup>['repository']) => r.renameSession('s1', 'x')],
  ])('throws with where it failed when %s fails', async (_, call) => {
    const { repository } = setup({
      'core.assistant_sessions': { error: { message: 'down' } },
      'core.assistant_messages': { error: { message: 'down' } },
    })
    await expect(call(repository)).rejects.toThrow(/assistant history: .* failed: down/)
  })

  it('throws when saving fails', async () => {
    const { repository } = setup({
      'core.assistant_sessions': { error: { message: 'down' } },
      'core.assistant_messages': { error: { message: 'duplicate key' } },
      'core.assistant_runs': { error: { message: '' } },
    })
    await expect(repository.addSession({ title: 'x', timeZone: 'UTC' })).rejects.toThrow('down')
    await expect(
      repository.addMessage({
        sessionId: 's1',
        position: 1,
        role: 'user',
        text: 'x',
        replyToId: null,
        looked: [],
      }),
    ).rejects.toThrow('duplicate key')
    await expect(repository.addRun(failedRun)).rejects.toThrow('save run failed: unknown error')
    await expect(repository.setSessionDeleted('s1', true)).rejects.toThrow('delete chat')
  })
})

describe('findAssistantHouseholdId', () => {
  it("finds the person's household, or null", async () => {
    const found = createSupabaseFake({ 'core.household_members': { data: { household_id: 'h1' } } })
    expect(await findAssistantHouseholdId(found.client, 'u1')).toBe('h1')
    const none = createSupabaseFake({ 'core.household_members': { data: null } })
    expect(await findAssistantHouseholdId(none.client, 'u1')).toBeNull()
    const broken = createSupabaseFake({ 'core.household_members': { error: { message: 'down' } } })
    await expect(findAssistantHouseholdId(broken.client, 'u1')).rejects.toThrow('find household')
  })
})
