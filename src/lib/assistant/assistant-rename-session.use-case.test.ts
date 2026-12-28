import { describe, expect, it } from 'vitest'
import { renameSession } from './assistant-rename-session.use-case'
import { createMemoryAssistantHistoryRepository } from './assistant-session.memory-repository'

describe('renameSession', () => {
  it('saves a trimmed title, refuses a blank one and reads a missing chat as not found', async () => {
    const history = createMemoryAssistantHistoryRepository()
    const session = await history.addSession({ title: 'Trays', timeZone: 'UTC' })
    const rename = renameSession({ history })

    expect(await rename(session.id, '  Aligner  ')).toEqual({ ok: true, value: undefined })
    expect((await history.findSession(session.id))?.title).toBe('Aligner')
    expect(await rename(session.id, '   ')).toEqual({ ok: false, error: 'invalid-input' })
    expect(await rename('nope', 'Aligner')).toEqual({ ok: false, error: 'not-found' })
  })
})
