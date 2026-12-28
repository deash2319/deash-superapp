import 'server-only'
import { z } from 'zod'
import type { Result } from '@/lib/result'
import { createRateGuard } from './ai-rate-guard'
import type { AiError, AiRequest } from './ai.types'
import { callGemini } from './gemini.provider'

export type { AiError, AiErrorKind, AiImage, AiMessage, AiRequest } from './ai.types'

const guard = createRateGuard()

const checkGuard = (task: string): Result<null, AiError> => {
  const taken = guard.take(task)
  if (taken === true) return { ok: true, value: null }
  return { ok: false, error: { kind: 'rate-limited', retryAfterSeconds: taken.retryAfterSeconds } }
}

/** Gemini reads a subset of JSON Schema; the `$schema` header is not part of it. */
const toGeminiSchema = (schema: z.ZodType) => {
  const jsonSchema: Record<string, unknown> = { ...z.toJSONSchema(schema, { io: 'input' }) }
  delete jsonSchema.$schema
  return jsonSchema
}

/**
 * Asks the model for a JSON answer shaped by `schema` and validates it, so callers only ever
 * see data that passed the schema. Use `.describe()` on fields to tell the model what each is.
 *
 * @example
 * const result = await generateObject({
 *   task: 'macros-estimate',
 *   system: 'You estimate calories.',
 *   messages: [{ role: 'user', text: 'chicken rice' }],
 *   schema: z.object({ calories: z.number() }),
 * })
 * if (!result.ok && result.error.kind === 'rate-limited') // ask to try again later
 */
export const generateObject = async <Schema extends z.ZodType>(
  request: AiRequest & { schema: Schema },
): Promise<Result<z.output<Schema>, AiError>> => {
  const allowed = checkGuard(request.task)
  if (!allowed.ok) return allowed

  const reply = await callGemini(request, {
    kind: 'json',
    jsonSchema: toGeminiSchema(request.schema),
  })
  if (!reply.ok) return reply

  let json: unknown
  try {
    json = JSON.parse(reply.value)
  } catch {
    return { ok: false, error: { kind: 'invalid-output', detail: 'reply was not JSON' } }
  }
  const parsed = request.schema.safeParse(json)
  if (!parsed.success) {
    return { ok: false, error: { kind: 'invalid-output', detail: parsed.error.message } }
  }
  return { ok: true, value: parsed.data }
}

/** Asks the model for a plain-text answer, such as a chat reply. */
export const generateText = async (request: AiRequest): Promise<Result<string, AiError>> => {
  const allowed = checkGuard(request.task)
  if (!allowed.ok) return allowed
  return callGemini(request, { kind: 'text' })
}
