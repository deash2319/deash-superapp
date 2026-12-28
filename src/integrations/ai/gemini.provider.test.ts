import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { callGemini, GEMINI_MODELS, joinFailures, readGoogleError } from './gemini.provider'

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

const googleError = (status: number, code: string, message: string) =>
  new Response(JSON.stringify({ error: { code: status, status: code, message } }), { status })

const reply = (text: string) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }))

const request = { task: 'test', messages: [{ role: 'user' as const, text: 'hi' }] }
const calledModels = () => fetchMock.mock.calls.map(([url]) => String(url).split('/').at(-1))

describe('GEMINI_MODELS', () => {
  it('lists the free-tier models best first', () => {
    expect(GEMINI_MODELS).toEqual([
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
    ])
  })
})

describe('readGoogleError', () => {
  it("reads Google's status and message", () => {
    const body = JSON.stringify({
      error: { code: 404, status: 'NOT_FOUND', message: 'models/x is not found' },
    })
    expect(readGoogleError(body, 'k')).toBe('NOT_FOUND: models/x is not found')
  })

  it('keeps plain text when the body is not that JSON', () => {
    expect(readGoogleError('  Service\n unavailable ', 'k')).toBe('Service unavailable')
  })

  it('masks the key if a message ever repeats it', () => {
    const body = JSON.stringify({ error: { status: 'INVALID_ARGUMENT', message: 'bad secret-1' } })
    expect(readGoogleError(body, 'secret-1')).toBe('INVALID_ARGUMENT: bad [key]')
  })

  it('cuts a long message to one short line', () => {
    const reason = readGoogleError('x'.repeat(500), 'k')
    expect(reason).toHaveLength(201)
    expect(reason.endsWith('…')).toBe(true)
  })

  it('gives an empty reason for an empty body', () => {
    expect(readGoogleError('', 'k')).toBe('')
  })
})

describe('joinFailures', () => {
  it('returns a single failure as it is', () => {
    expect(joinFailures([{ kind: 'failed', detail: 'a' }])).toEqual({ kind: 'failed', detail: 'a' })
  })

  it('keeps a plain rate limit when every model was rate limited', () => {
    const limited = { kind: 'rate-limited' as const, retryAfterSeconds: 9 }
    expect(joinFailures([limited, limited])).toEqual(limited)
  })

  it('names every model tried when more than one failed', () => {
    const joined = joinFailures([
      { kind: 'failed', detail: 'm1 answered 404' },
      { kind: 'rate-limited', retryAfterSeconds: 5 },
    ])
    expect(joined).toEqual({
      kind: 'rate-limited',
      retryAfterSeconds: 5,
      detail: 'm1 answered 404; rate-limited',
    })
  })

  it('says no model was tried for an empty list', () => {
    expect(joinFailures([])).toEqual({ kind: 'failed', detail: 'no model' })
  })
})

describe('callGemini', () => {
  it('asks each model in order until one answers', async () => {
    fetchMock
      .mockResolvedValueOnce(googleError(404, 'NOT_FOUND', 'gone'))
      .mockResolvedValueOnce(googleError(503, 'UNAVAILABLE', 'busy'))
      .mockResolvedValueOnce(reply('hello'))
    expect(await callGemini(request, { kind: 'text' })).toEqual({ ok: true, value: 'hello' })
    expect(calledModels()).toEqual([
      'gemini-3.8-flash:generateContent',
      'gemini-3.5-flash-lite:generateContent',
      'gemini-3.1-flash-lite:generateContent',
    ])
  })

  it("puts each model's status and Google's reason in the detail", async () => {
    fetchMock
      .mockResolvedValueOnce(googleError(404, 'NOT_FOUND', 'gone'))
      .mockResolvedValueOnce(googleError(400, 'INVALID_ARGUMENT', 'bad schema'))
    const result = await callGemini(request, { kind: 'text' }, ['m1', 'm2'])
    expect(result).toEqual({
      ok: false,
      error: {
        kind: 'failed',
        detail: 'm1 answered 404 (NOT_FOUND: gone); m2 answered 400 (INVALID_ARGUMENT: bad schema)',
      },
    })
  })

  it('stops at the first model when the key is refused', async () => {
    fetchMock.mockResolvedValue(googleError(403, 'PERMISSION_DENIED', 'API not enabled'))
    const result = await callGemini(request, { kind: 'text' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(result).toEqual({
      ok: false,
      error: {
        kind: 'failed',
        detail: 'gemini-3.8-flash answered 403 (PERMISSION_DENIED: API not enabled)',
      },
    })
  })

  it('names the model when Google cannot be reached', async () => {
    fetchMock.mockRejectedValue(new Error('timeout'))
    const result = await callGemini(request, { kind: 'text' }, ['m1'])
    expect(result).toEqual({
      ok: false,
      error: { kind: 'failed', detail: 'm1 unreachable: Error: timeout' },
    })
  })

  it('does not try another model for an empty reply', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ candidates: [] })))
    const result = await callGemini(request, { kind: 'text' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(result).toEqual({ ok: false, error: { kind: 'failed', detail: 'empty reply' } })
  })

  it('says the key is missing without calling Google', async () => {
    vi.stubEnv('GEMINI_API_KEY', '')
    expect(await callGemini(request, { kind: 'text' })).toEqual({
      ok: false,
      error: { kind: 'not-configured' },
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
