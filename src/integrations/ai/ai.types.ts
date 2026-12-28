/** A picture sent with a message, such as a meal photo. `base64` holds the bytes, no data: prefix. */
export type AiImage = { mimeType: string; base64: string }

/** One turn of a conversation. `model` is the assistant's own earlier reply. */
export type AiMessage = { role: 'user' | 'model'; text: string; images?: readonly AiImage[] }

/** What every request names: who is asking (for model choice and rate limits) and what is said. */
export type AiRequest = {
  /** Short name of the job, such as `macros-estimate`; counts toward its own rate limit. Every job uses `GEMINI_MODELS`. */
  task: string
  /** Standing instructions for the model, separate from the conversation. */
  system?: string
  messages: readonly AiMessage[]
}

/**
 * Expected failures, so callers can tell the person something useful.
 * - `not-configured`: `GEMINI_API_KEY` is not set on this deployment.
 * - `rate-limited`: Google's free tier or our own guard said wait; `retryAfterSeconds` when known.
 * - `blocked`: the model refused the content (safety filters).
 * - `invalid-output`: the reply was not the JSON the caller's schema asked for.
 * - `failed`: anything else (network, timeout, an error status from Google). `detail` names each
 *   model tried with its status and Google's reason, for the server log; never shown as is.
 */
export type AiErrorKind =
  'not-configured' | 'rate-limited' | 'blocked' | 'invalid-output' | 'failed'

export type AiError = { kind: AiErrorKind; retryAfterSeconds?: number; detail?: string }
