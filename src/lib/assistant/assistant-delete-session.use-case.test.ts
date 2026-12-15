import { describe, expect, it } from 'vitest'
import { deleteSession } from './assistant-delete-session.use-case'
import { createMemoryAssistantHistoryRepository } from './assistant-session.memory-repository'

describe('deleteSession', () => {
  it('takes a chat off the list, and reads a missing one as not found', async () => {
    const history = createMemoryAssistantHistoryRepository()
    const session = await history.addSession({ title: 'Trays', timeZone: 'UTC' })
    const remove = deleteSession({ history })

    expect(await remove(session.id)).toEqual({ ok: true, value: undefined })
    expect(await history.listSessions(10)).toEqual([])
    expect(await remove(session.id)).toEqual({ ok: false, error: 'not-found' })
  })
})
