import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { generateObject, generateText } from './ai'
import { createRateGuard } from './ai-rate-guard'
import { GEMINI_MODELS } from './gemini.provider'

const reply = (text: string) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), {
    status: 200,
  })

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubEnv('GEMINI_API_KEY', 'test-key')
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

const meal = z.object({ name: z.string(), calories: z.number() })
let taskNo = 0
/** A fresh task name per call, so the module's rate guard never runs out across tests. */
const task = () => `test-${(taskNo += 1)}`

describe('generateObject', () => {
  it('returns the reply once it passes the schema', async () => {
    fetchMock.mockResolvedValue(reply('{"name":"chicken rice","calories":610}'))
    const result = await generateObject({
      task: task(),
      system: 'Estimate calories.',
      messages: [{ role: 'user', text: 'chicken rice' }],
      schema: meal,
    })
    expect(result).toEqual({ ok: true, value: { name: 'chicken rice', calories: 610 } })
  })

  it('sends the key in a header, the schema and any photo', async () => {
    fetchMock.mockResolvedValue(reply('{"name":"x","calories":1}'))
    await generateObject({
      task: task(),
      messages: [
        { role: 'user', text: 'this', images: [{ mimeType: 'image/jpeg', base64: 'AAA' }] },
      ],
      schema: meal,
    })
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(String(url)).not.toContain('test-key')
    expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('test-key')
    const body = JSON.parse(String(init?.body))
    expect(body.contents[0].parts[0]).toEqual({
      inlineData: { mimeType: 'image/jpeg', data: 'AAA' },
    })
    expect(body.generationConfig.responseJsonSchema.required).toEqual(['name', 'calories'])
    expect(body.generationConfig.responseJsonSchema.$schema).toBeUndefined()
  })

  it('refuses a reply that does not fit the schema', async () => {
    fetchMock.mockResolvedValue(reply('{"name":"x"}'))
    const result = await generateObject({ task: task(), messages: [], schema: meal })
    expect(result).toMatchObject({ ok: false, error: { kind: 'invalid-output' } })
  })

  it('refuses a reply that is not JSON', async () => {
    fetchMock.mockResolvedValue(reply('about 600 kcal'))
    const result = await generateObject({ task: task(), messages: [], schema: meal })
    expect(result).toMatchObject({ ok: false, error: { kind: 'invalid-output' } })
  })
})

describe('generateText', () => {
  it('leaves out the model thinking', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: { parts: [{ text: 'hmm', thought: true }, { text: 'You ate 1,430 kcal.' }] },
            },
          ],
        }),
      ),
    )
    const result = await generateText({
      task: task(),
      messages: [{ role: 'user', text: 'How much today?' }],
    })
    expect(result).toEqual({ ok: true, value: 'You ate 1,430 kcal.' })
  })

  it('says when the key is missing, without calling Google', async () => {
    vi.stubEnv('GEMINI_API_KEY', '')
    const result = await generateText({ task: task(), messages: [] })
    expect(result).toEqual({ ok: false, error: { kind: 'not-configured' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('tries the next model when one is rate limited, then reports the limit', async () => {
    const limited = () =>
      new Response('{"error":{"details":[{"retryDelay":"34s"}]}}', { status: 429 })
    fetchMock.mockImplementation(async () => limited())
    const result = await generateText({ task: task(), messages: [] })
    expect(fetchMock).toHaveBeenCalledTimes(GEMINI_MODELS.length)
    expect(result).toEqual({ ok: false, error: { kind: 'rate-limited', retryAfterSeconds: 34 } })
  })

  it('uses the next model when the first is down', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(reply('ok'))
    expect(await generateText({ task: task(), messages: [] })).toEqual({ ok: true, value: 'ok' })
  })

  it('reports content the model refused', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } })),
    )
    const result = await generateText({ task: task(), messages: [] })
    expect(result).toMatchObject({ ok: false, error: { kind: 'blocked' } })
  })

  it('stops a task that calls too often', async () => {
    fetchMock.mockImplementation(async () => reply('ok'))
    const name = task()
    for (let call = 0; call < 10; call += 1) await generateText({ task: name, messages: [] })
    const result = await generateText({ task: name, messages: [] })
    expect(result).toMatchObject({ ok: false, error: { kind: 'rate-limited' } })
    expect(fetchMock).toHaveBeenCalledTimes(10)
  })
})

describe('createRateGuard', () => {
  it('frees a slot once the window has passed', () => {
    const guard = createRateGuard(1, 1000)
    expect(guard.take('a', 0)).toBe(true)
    expect(guard.take('a', 500)).toEqual({ retryAfterSeconds: 1 })
    expect(guard.take('b', 500)).toBe(true)
    expect(guard.take('a', 1000)).toBe(true)
  })
})
