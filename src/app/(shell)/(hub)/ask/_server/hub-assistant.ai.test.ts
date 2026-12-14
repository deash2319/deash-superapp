import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { hubAssistantAi } from './hub-assistant.ai'

const generateObject = vi.fn()
const generateText = vi.fn()

vi.mock('@/integrations/ai/ai', () => ({
  generateObject: (request: unknown) => generateObject(request),
  generateText: (request: unknown) => generateText(request),
}))

const prompt = {
  system: 'Be brief.',
  turns: [
    { role: 'user' as const, text: 'Hi' },
    { role: 'assistant' as const, text: 'Hello' },
    { role: 'user' as const, text: 'Which tray?' },
  ],
}

describe('hubAssistantAi', () => {
  beforeEach(() => {
    generateObject.mockReset()
    generateText.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('sends turns as Gemini messages under its own task', async () => {
    generateText.mockResolvedValue({ ok: true, value: 'Tray 5.' })

    expect(await hubAssistantAi.generateText(prompt)).toEqual({ ok: true, value: 'Tray 5.' })
    expect(generateText).toHaveBeenCalledWith({
      task: 'hub-assistant',
      system: 'Be brief.',
      messages: [
        { role: 'user', text: 'Hi' },
        { role: 'model', text: 'Hello' },
        { role: 'user', text: 'Which tray?' },
      ],
    })
  })

  it('passes the schema through for structured replies', async () => {
    const schema = z.object({ reads: z.array(z.string()) })
    generateObject.mockResolvedValue({ ok: true, value: { reads: ['aligner.today'] } })

    const result = await hubAssistantAi.generateObject({ ...prompt, schema })

    expect(result).toEqual({ ok: true, value: { reads: ['aligner.today'] } })
    expect(generateObject).toHaveBeenCalledWith(expect.objectContaining({ schema }))
  })

  it.each([
    ['not-configured', 'not-configured'],
    ['rate-limited', 'rate-limited'],
    ['blocked', 'failed'],
    ['invalid-output', 'failed'],
    ['failed', 'failed'],
  ])('turns a %s error into %s, keeping the reason', async (kind, failure) => {
    generateText.mockResolvedValue({ ok: false, error: { kind, detail: 'why' } })

    expect(await hubAssistantAi.generateText(prompt)).toEqual({
      ok: false,
      error: { kind: failure, detail: `${kind}: why` },
    })
  })

  it('names only the kind when the helper gave no reason', async () => {
    generateObject.mockResolvedValue({ ok: false, error: { kind: 'rate-limited' } })

    const result = await hubAssistantAi.generateObject({ ...prompt, schema: z.object({}) })

    expect(result).toEqual({ ok: false, error: { kind: 'rate-limited', detail: 'rate-limited' } })
  })
})
