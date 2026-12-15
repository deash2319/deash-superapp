import { describe, expect, it } from 'vitest'
import { restoreSession } from './assistant-restore-session.use-case'
import { createMemoryAssistantHistoryRepository } from './assistant-session.memory-repository'

describe('restoreSession', () => {
  it('brings a deleted chat back, and reads a live or missing one as not found', async () => {
    const history = createMemoryAssistantHistoryRepository()
    const session = await history.addSession({ title: 'Trays', timeZone: 'UTC' })
    const restore = restoreSession({ history })

    expect(await restore(session.id)).toEqual({ ok: false, error: 'not-found' })
    await history.setSessionDeleted(session.id, true)
    expect(await restore(session.id)).toEqual({ ok: true, value: undefined })
    expect((await history.findSession(session.id))?.title).toBe('Trays')
  })
})
