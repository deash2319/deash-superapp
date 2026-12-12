import 'server-only'
import type { Result } from '@/lib/result'
import type { AiError, AiMessage, AiRequest } from './ai.types'

// Plain fetch to the REST API rather than an SDK: one endpoint is all we need, and no new dependency.
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'
const TIMEOUT_MS = 30_000

/**
 * Free-tier models, best first. When one is rate limited or unavailable the next is tried,
 * because the free tier's daily allowance per model is small. Check the free-tier list on
 * Google's pricing page before changing these.
 */
export const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'] as const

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

/** Errors worth trying the next model for: limits, outages and a model that has gone. */
const isWorthNextModel = (error: AiError) =>
  error.kind === 'rate-limited' || (error.kind === 'failed' && error.detail !== 'empty reply')

const callModel = async (
  model: string,
  key: string,
  body: unknown,
): Promise<Result<string, AiError>> => {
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
    return { ok: false, error: { kind: 'failed', detail: String(error) } }
  }
  if (response.status === 429) {
    const retryAfterSeconds = readRetryAfter(await response.text())
    return { ok: false, error: { kind: 'rate-limited', retryAfterSeconds } }
  }
  if (!response.ok) {
    return { ok: false, error: { kind: 'failed', detail: `${model} answered ${response.status}` } }
  }
  return readText((await response.json()) as GeminiResponse)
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
  let last: Result<string, AiError> = { ok: false, error: { kind: 'failed', detail: 'no model' } }
  for (const model of models) {
    last = await callModel(model, key, body)
    if (last.ok || !isWorthNextModel(last.error)) return last
  }
  return last
}
