import type { z } from 'zod'
import type { Result } from '@/lib/result'
import type { AI_FAILURES } from './assistant.constants'
import type { ChatTurn } from './assistant.types'

export type AiFailure = (typeof AI_FAILURES)[number]

/** Why an AI call failed: the kind the screen explains, and the helper's reason for diagnosis. */
export type AiProblem = { kind: AiFailure; detail?: string }

export type AiPrompt = { system: string; turns: readonly ChatTurn[] }

/** The AI the assistant talks to. The Gemini adapter lives in `src/integrations/ai`. */
export type AssistantAi = {
  /** Returns JSON checked against `schema`; output that does not match is a `failed`. */
  generateObject: <T>(prompt: AiPrompt & { schema: z.ZodType<T> }) => Promise<Result<T, AiProblem>>
  generateText: (prompt: AiPrompt) => Promise<Result<string, AiProblem>>
}
