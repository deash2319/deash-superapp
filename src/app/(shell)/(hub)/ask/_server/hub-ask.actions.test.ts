import { beforeEach, describe, expect, it, vi } from 'vitest'
import { askHubAssistant } from './hub-ask.actions'

const userId = vi.fn()
const ask = vi.fn()

vi.mock('@/lib/auth/signed-in-user', () => ({ getSignedInUserId: () => userId() }))
vi.mock('@/apps/assistant-sources', () => ({ assistantSources: [] }))
vi.mock('./hub-assistant.ai', () => ({ hubAssistantAi: {} }))
vi.mock('@/lib/assistant/assistant-ask.use-case', () => ({
  askAssistant: () => (input: unknown) => ask(input),
}))

const valid = { question: 'Which tray?', history: [], timeZone: 'Asia/Singapore' }

describe('askHubAssistant', () => {
  beforeEach(() => {
    userId.mockResolvedValue('me')
    ask.mockReset().mockResolvedValue({ ok: true, value: { text: 'Tray 5.', looked: [] } })
  })

  it('answers a signed-in person with the time of asking and their time zone', async () => {
    expect(await askHubAssistant(valid)).toEqual({
      ok: true,
      value: { text: 'Tray 5.', looked: [] },
    })
    expect(ask).toHaveBeenCalledWith({
      question: 'Which tray?',
      history: [],
      context: { now: expect.any(Date), timeZone: 'Asia/Singapore' },
    })
  })

  it('refuses anyone who is not signed in', async () => {
    userId.mockResolvedValue(null)

    expect(await askHubAssistant(valid)).toEqual({ ok: false, error: 'signed-out' })
    expect(ask).not.toHaveBeenCalled()
  })

  it('rejects input that does not match the request shape', async () => {
    expect(await askHubAssistant({ ...valid, question: '' })).toEqual({
      ok: false,
      error: 'invalid-question',
    })
    expect(await askHubAssistant('Which tray?')).toEqual({ ok: false, error: 'invalid-question' })
    expect(ask).not.toHaveBeenCalled()
  })
})
