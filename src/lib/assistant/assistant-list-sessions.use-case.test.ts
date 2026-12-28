import { describe, expect, it } from 'vitest'
import { listSessions } from './assistant-list-sessions.use-case'
import { createMemoryAssistantHistoryRepository } from './assistant-session.memory-repository'
import { SESSIONS_LIST_MAX } from './assistant-session.entity'

describe('listSessions', () => {
  it('lists live chats, up to the list limit', async () => {
    const history = createMemoryAssistantHistoryRepository()
    for (let i = 0; i < SESSIONS_LIST_MAX + 2; i += 1) {
      await history.addSession({ title: `Chat ${i}`, timeZone: 'UTC' })
    }
    expect(await listSessions({ history })()).toHaveLength(SESSIONS_LIST_MAX)
  })
})
