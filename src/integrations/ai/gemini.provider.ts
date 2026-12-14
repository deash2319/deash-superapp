import 'server-only'
import type { Result } from '@/lib/result'
import type { AiError, AiMessage, AiRequest } from './ai.types'

// Plain fetch to the REST API rather than an SDK: one endpoint is all we need, and no new dependency.
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'
const TIMEOUT_MS = 30_000

/**
 * Free-tier models, best first. When one is rate limited or unavailable the next is tried,
 * because the free tier's daily allowance per model is small. Check the free-tier list on
 * Google's pricing page before changing these (all three were free and stable in Dec 2026).
 */
export const GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
] as const

/** Longest piece of Google's own error message kept, so a log line stays one readable line. */
const GOOGLE_MESSAGE_MAX = 200

/** What a call asks Gemini for on top of the conversation. */
export type GeminiOutput = { kind: 'text' } | { kind: 'json'; jsonSchema: Record<string, unknown> }

type GeminiPart = { text?: string; thought?: boolean }
type GeminiResponse = {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[]
  promptFeedback?: { blockReason?: string }
}

const toContent = ({ role, text, images = [] }: AiMessage) => ({
  role,
  parts: [
    ...images.map((image) => ({ inlineData: { mimeType: image.mimeType, data: image.base64 } })),
    { text },
  ],
})

const toBody = ({ system, messages }: AiRequest, output: GeminiOutput) => ({
  ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
  contents: messages.map(toContent),
  ...(output.kind === 'json'
    ? {
        generationConfig: {
          responseMimeType: 'application/json',
          responseJsonSchema: output.jsonSchema,
        },
      }
    : {}),
})

/** Google sends `retryDelay: "34s"` inside the error body when it rate limits. */
const readRetryAfter = (body: string) => {
  const match = /"retryDelay":\s*"(\d+(?:\.\d+)?)s"/.exec(body)
  return match?.[1] ? Math.ceil(Number(match[1])) : undefined
}

/** Text of the first answer, without the model's thinking parts. */
const readText = (data: GeminiResponse): Result<string, AiError> => {
  if (data.promptFeedback?.blockReason) {
    return { ok: false, error: { kind: 'blocked', detail: data.promptFeedback.blockReason } }
  }
  const candidate = data.candidates?.[0]
  if (candidate?.finishReason === 'SAFETY' || candidate?.finishReason === 'PROHIBITED_CONTENT') {
    return { ok: false, error: { kind: 'blocked', detail: candidate.finishReason } }
  }
  const text = (candidate?.content?.parts ?? [])
    .filter((part) => !part.thought && typeof part.text === 'string')
    .map((part) => part.text)
    .join('')
  if (!text) return { ok: false, error: { kind: 'failed', detail: 'empty reply' } }
  return { ok: true, value: text }
}

/**
 * Google's reason from an error body (`{ error: { status, message } }`), such as
 * `NOT_FOUND: models/x is not found` or `INVALID_ARGUMENT: API key not valid`. Plain text when
 * the body is not that JSON. The key is masked in case a message ever repeats it.
 */
export const readGoogleError = (body: string, key: string) => {
  let reason = body.trim()
  try {
    const parsed = JSON.parse(body) as { error?: { status?: string; message?: string } }
    const { status, message } = parsed.error ?? {}
    if (status || message) reason = [status, message].filter(Boolean).join(': ')
  } catch {
    // Not JSON: keep the text as it is.
  }
  const masked = key ? reason.split(key).join('[key]') : reason
  const oneLine = masked.replace(/\s+/g, ' ')
  return oneLine.length <= GOOGLE_MESSAGE_MAX ? oneLine : `${oneLine.slice(0, GOOGLE_MESSAGE_MAX)}…`
}

/**
 * A rejected key or a project without access fails the same on every model, so those stop at
 * once; limits, outages, a model that has gone and network errors try the next model.
 */
const isSameForEveryModel = (status: number) => status === 401 || status === 403

type ModelOutcome = { result: Result<string, AiError>; tryNext: boolean }

const callModel = async (model: string, key: string, body: unknown): Promise<ModelOutcome> => {
  let response: Response
  try {
    response = await fetch(`${ENDPOINT}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    })
  } catch (error) {
    return {
      result: {
        ok: false,
        error: { kind: 'failed', detail: `${model} unreachable: ${String(error)}` },
      },
      tryNext: true,
    }
  }
  if (response.status === 429) {
    const retryAfterSeconds = readRetryAfter(await response.text())
    return {
      result: { ok: false, error: { kind: 'rate-limited', retryAfterSeconds } },
      tryNext: true,
    }
  }
  if (!response.ok) {
    const reason = readGoogleError(await response.text(), key)
    const detail = `${model} answered ${response.status}${reason ? ` (${reason})` : ''}`
    return {
      result: { ok: false, error: { kind: 'failed', detail } },
      tryNext: !isSameForEveryModel(response.status),
    }
  }
  // An empty or blocked reply is about this request, not this model, so the next would agree.
  return { result: readText((await response.json()) as GeminiResponse), tryNext: false }
}

/**
 * The last model's error, carrying one line on every model tried when more than one was, so the
 * server log shows why each said no (say one model gone and the next rate limited).
 */
export const joinFailures = (failures: readonly AiError[]): AiError => {
  const last = failures.at(-1) ?? { kind: 'failed', detail: 'no model' }
  if (failures.length < 2 || failures.every((failure) => failure.kind === 'rate-limited')) {
    return last
  }
  const detail = failures.map((failure) => failure.detail ?? failure.kind).join('; ')
  return { ...last, detail }
}

/**
 * Sends one request to Gemini and returns the reply's text. Tries each model in turn when one
 * is rate limited or down. Server only: the key never leaves the server.
 */
export const callGemini = async (
  request: AiRequest,
  output: GeminiOutput,
  models: readonly string[] = GEMINI_MODELS,
): Promise<Result<string, AiError>> => {
  const key = process.env.GEMINI_API_KEY
  if (!key) return { ok: false, error: { kind: 'not-configured' } }

  const body = toBody(request, output)
  const failures: AiError[] = []
  for (const model of models) {
    const { result, tryNext } = await callModel(model, key, body)
    if (result.ok) return result
    failures.push(result.error)
    if (!tryNext) break
  }
  return { ok: false, error: joinFailures(failures) }
}
