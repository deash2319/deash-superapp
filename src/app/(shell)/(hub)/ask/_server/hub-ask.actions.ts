'use server'

import { assistantSources } from '@/apps/assistant-sources'
import { askAssistant, type AssistantReply } from '@/lib/assistant/assistant-ask.use-case'
import type { AiFailure } from '@/lib/assistant/assistant.ports'
import { askRequestSchema } from '@/lib/assistant/assistant.types'
import { getSignedInUserId } from '@/lib/auth/signed-in-user'
import type { Result } from '@/lib/result'
import { hubAssistantAi } from './hub-assistant.ai'

export type AskError = AiFailure | 'invalid-question' | 'signed-out'

const ask = askAssistant({ ai: hubAssistantAi, sources: assistantSources })

/** Answers one question from the Ask screen. Reads data as the signed-in person; never writes. */
export const askHubAssistant = async (
  input: unknown,
): Promise<Result<AssistantReply, AskError>> => {
  const parsed = askRequestSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'invalid-question' }
  if (!(await getSignedInUserId())) return { ok: false, error: 'signed-out' }

  const { question, history, timeZone } = parsed.data
  return ask({ question, history, context: { now: new Date(), timeZone } })
}
