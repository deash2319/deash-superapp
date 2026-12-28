import 'server-only'
import { generateObject, generateText, type AiError } from '@/integrations/ai/ai'
import type { AiFailure, AiPrompt, AiProblem, AssistantAi } from '@/lib/assistant/assistant.ports'
import type { Result } from '@/lib/result'

/** Counts toward the AI helper's per-task limit; each question uses two calls. */
const TASK = 'hub-assistant'

const toMessages = ({ turns }: AiPrompt) =>
  turns.map(({ role, text }) => ({
    role: role === 'user' ? ('user' as const) : ('model' as const),
    text,
  }))

/** Blocked replies and replies that broke the schema both read as "couldn't answer". */
const toFailure = (error: AiError): AiFailure =>
  error.kind === 'not-configured' || error.kind === 'rate-limited' ? error.kind : 'failed'

const describe = ({ kind, detail }: AiError) => (detail ? `${kind}: ${detail}` : kind)

/** Keeps the helper's reason, so a saved run can say why it failed. */
const settle = <T>(result: Result<T, AiError>): Result<T, AiProblem> => {
  if (result.ok) return result
  const detail = describe(result.error)
  console.error('hub assistant AI call failed', detail)
  return { ok: false, error: { kind: toFailure(result.error), detail } }
}

/** The Our Hub assistant's AI, on the shared Gemini helper. */
export const hubAssistantAi: AssistantAi = {
  generateObject: async (prompt) =>
    settle(
      await generateObject({
        task: TASK,
        system: prompt.system,
        messages: toMessages(prompt),
        schema: prompt.schema,
      }),
    ),
  generateText: async (prompt) =>
    settle(await generateText({ task: TASK, system: prompt.system, messages: toMessages(prompt) })),
}
