import { describe, expect, it } from 'vitest'
import { createMemoryAssistantHistoryRepository } from './assistant-session.memory-repository'
import type { RunDraft } from './assistant-session.repository'

const counter = () => {
  let next = 0
  return () => `id-${++next}`
}

const clock = (...isoTimes: string[]) => {
  let index = 0
  return () => new Date(isoTimes[Math.min(index++, isoTimes.length - 1)]!)
}

const setup = (now = () => new Date('2026-12-14T05:00:00.000Z')) =>
  createMemoryAssistantHistoryRepository({ newId: counter(), now })

describe('memory assistant history repository', () => {
  it('starts a chat and keeps its messages in order, counting them like the table does', async () => {
    const history = setup(
      clock('2026-12-14T05:00:00Z', '2026-12-14T05:01:00Z', '2026-12-14T05:02:00Z'),
    )
    const session = await history.addSession({ title: 'Trays', timeZone: 'Asia/Singapore' })
    const draft = { sessionId: session.id, replyToId: null, looked: [] }
    await history.addMessage({ ...draft, position: 2, role: 'assistant', text: 'Tray 5.' })
    await history.addMessage({ ...draft, position: 1, role: 'user', text: 'Which tray?' })

    expect((await history.listMessages(session.id)).map((m) => m.text)).toEqual([
      'Which tray?',
      'Tray 5.',
    ])
    expect(await history.findSession(session.id)).toEqual({
      id: session.id,
      title: 'Trays',
      messageCount: 2,
      lastMessageAt: new Date('2026-12-14T05:02:00Z'),
    })
  })

  it('refuses a message in a chat that is not there, or in a place already taken', async () => {
    const history = setup()
    const draft = { replyToId: null, looked: [], role: 'user' as const, text: 'Hi', position: 1 }
    await expect(history.addMessage({ ...draft, sessionId: 'nope' })).rejects.toThrow()
    const session = await history.addSession({ title: 'Hi', timeZone: 'UTC' })
    await history.addMessage({ ...draft, sessionId: session.id })
    await expect(history.addMessage({ ...draft, sessionId: session.id })).rejects.toThrow()
  })

  it('lists live chats, most recently used first, up to the limit', async () => {
    const history = setup(
      clock('2026-12-14T05:00:00Z', '2026-12-14T06:00:00Z', '2026-12-14T07:00:00Z'),
    )
    const older = await history.addSession({ title: 'Older', timeZone: 'UTC' })
    const newer = await history.addSession({ title: 'Newer', timeZone: 'UTC' })
    await history.addMessage({
      sessionId: older.id,
      position: 1,
      role: 'user',
      text: 'Back again',
      replyToId: null,
      looked: [],
    })

    expect((await history.listSessions(10)).map((s) => s.title)).toEqual(['Older', 'Newer'])
    expect(await history.listSessions(1)).toHaveLength(1)
    await history.setSessionDeleted(newer.id, true)
    expect((await history.listSessions(10)).map((s) => s.title)).toEqual(['Older'])
  })

  it('renames, deletes and brings back a chat, and says when there was nothing to change', async () => {
    const history = setup()
    const session = await history.addSession({ title: 'Trays', timeZone: 'UTC' })

    expect(await history.renameSession(session.id, 'Aligner')).toBe(true)
    expect((await history.findSession(session.id))?.title).toBe('Aligner')
    expect(await history.setSessionDeleted(session.id, true)).toBe(true)
    expect(await history.setSessionDeleted(session.id, true)).toBe(false)
    expect(await history.findSession(session.id)).toBeNull()
    expect(await history.renameSession(session.id, 'Gone')).toBe(false)
    expect(await history.setSessionDeleted(session.id, false)).toBe(true)
    expect((await history.findSession(session.id))?.title).toBe('Aligner')
    expect(await history.setSessionDeleted('nope', true)).toBe(false)
  })

  it('keeps each attempt for tests to look at', async () => {
    const history = setup()
    const run = { sessionId: 's1', questionId: 'q1', status: 'failed' } as RunDraft
    await history.addRun(run)
    expect(history.runs()).toEqual([run])
  })
})
