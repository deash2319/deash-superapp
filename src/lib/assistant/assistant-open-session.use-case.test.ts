import { describe, expect, it } from 'vitest'
import { openSession } from './assistant-open-session.use-case'
import { createMemoryAssistantHistoryRepository } from './assistant-session.memory-repository'

describe('openSession', () => {
  it('opens a chat with its messages, and reads a missing one as not found', async () => {
    const history = createMemoryAssistantHistoryRepository()
    const session = await history.addSession({ title: 'Trays', timeZone: 'UTC' })
    await history.addMessage({
      sessionId: session.id,
      position: 1,
      role: 'user',
      text: 'Which tray?',
      replyToId: null,
      looked: [],
    })
    const open = openSession({ history })

    const opened = await open(session.id)
    expect(opened.ok && opened.value.messages.map((m) => m.text)).toEqual(['Which tray?'])
    expect(opened.ok && opened.value.session.messageCount).toBe(1)
    expect(await open('nope')).toEqual({ ok: false, error: 'not-found' })
  })
})
