import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  askHubAssistant,
  deleteHubAskSession,
  renameHubAskSession,
  restoreHubAskSession,
} from './hub-ask.actions'

const app = {
  ask: vi.fn(),
  rename: vi.fn(),
  remove: vi.fn(),
  restore: vi.fn(),
}
const signedIn = vi.fn()

vi.mock('./hub-ask.queries', () => ({ getSignedInAskHistory: () => signedIn() }))

const profile = vi.hoisted(() => vi.fn())
vi.mock('@/lib/hub-context/hub-context.queries', () => ({ getHubGreeting: () => profile() }))

const id = '6f1c2b0a-5d3e-4c8f-9a7b-1e2d3c4b5a69'
const valid = { question: 'Which tray?', timeZone: 'Asia/Singapore' }
const value = {
  sessionId: id,
  questionId: id,
  reply: { ok: true, value: { text: 'Tray 5.', looked: [] } },
}

describe('askHubAssistant', () => {
  beforeEach(() => {
    signedIn.mockResolvedValue(app)
    profile.mockResolvedValue({ name: 'Deon', partner: 'Ash' })
    app.ask.mockReset().mockResolvedValue({ ok: true, value })
  })

  it('asks in the chat with the time of asking, their time zone and who is asking', async () => {
    expect(await askHubAssistant({ ...valid, sessionId: id })).toEqual({ ok: true, value })
    expect(app.ask).toHaveBeenCalledWith({
      sessionId: id,
      question: 'Which tray?',
      context: {
        now: expect.any(Date),
        timeZone: 'Asia/Singapore',
        people: { asker: 'Deon', partner: 'Ash' },
      },
    })
  })

  it('still asks when names cannot be read', async () => {
    profile.mockResolvedValue({ name: null, partner: null })
    await askHubAssistant(valid)
    expect(app.ask).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.objectContaining({ people: { asker: null, partner: null } }),
      }),
    )
  })

  it('passes on a retry of the last question', async () => {
    await askHubAssistant({ ...valid, sessionId: id, retryOf: id })
    expect(app.ask).toHaveBeenCalledWith(expect.objectContaining({ retryOf: id }))
  })

  it('refuses anyone who is not signed in', async () => {
    signedIn.mockResolvedValue(null)

    expect(await askHubAssistant(valid)).toEqual({ ok: false, error: 'signed-out' })
    expect(app.ask).not.toHaveBeenCalled()
  })

  it('rejects input that does not match the request shape', async () => {
    expect(await askHubAssistant({ ...valid, question: '' })).toEqual({
      ok: false,
      error: 'invalid-question',
    })
    expect(await askHubAssistant('Which tray?')).toEqual({ ok: false, error: 'invalid-question' })
    expect(await askHubAssistant({ ...valid, sessionId: 'chat-1' })).toEqual({
      ok: false,
      error: 'invalid-question',
    })
    expect(app.ask).not.toHaveBeenCalled()
  })
})

describe('chat actions', () => {
  beforeEach(() => {
    signedIn.mockResolvedValue(app)
    for (const action of [app.rename, app.remove, app.restore]) {
      action.mockReset().mockResolvedValue({ ok: true, value: undefined })
    }
  })

  it('renames, deletes and brings back one of their chats', async () => {
    expect(await renameHubAskSession(id, 'Trays')).toEqual({ ok: true, value: undefined })
    expect(app.rename).toHaveBeenCalledWith(id, 'Trays')
    expect(await deleteHubAskSession(id)).toEqual({ ok: true, value: undefined })
    expect(app.remove).toHaveBeenCalledWith(id)
    expect(await restoreHubAskSession(id)).toEqual({ ok: true, value: undefined })
    expect(app.restore).toHaveBeenCalledWith(id)
  })

  it('rejects ids that are not ids, and titles that are not text', async () => {
    expect(await deleteHubAskSession('chat-1')).toEqual({ ok: false, error: 'invalid-input' })
    expect(await renameHubAskSession(id, 42)).toEqual({ ok: false, error: 'invalid-input' })
    expect(app.remove).not.toHaveBeenCalled()
    expect(app.rename).not.toHaveBeenCalled()
  })

  it('refuses anyone who is not signed in', async () => {
    signedIn.mockResolvedValue(null)
    expect(await restoreHubAskSession(id)).toEqual({ ok: false, error: 'signed-out' })
    expect(app.restore).not.toHaveBeenCalled()
  })
})
