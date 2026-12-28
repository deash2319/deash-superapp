'use server'

import { z } from 'zod'
import type { AskInSessionValue } from '@/lib/assistant/assistant-ask-in-session.use-case'
import type { AssistantHistoryError } from '@/lib/assistant/assistant-session.entity'
import { askRequestSchema } from '@/lib/assistant/assistant.types'
import { getHubGreeting } from '@/lib/hub-context/hub-context.queries'
import type { Result } from '@/lib/result'
import { getSignedInAskHistory } from './hub-ask.queries'

// Each action is a door from the phone into the server. Anyone can knock on it directly, so
// every one checks who is signed in and checks its input with zod before a use case runs.

export type AskError = 'invalid-question' | 'signed-out' | 'not-found'

export type ChatError = AssistantHistoryError | 'signed-out'

/**
 * Answers one question from the Ask screen and saves it in the person's own chat. Reads app
 * data as the signed-in person, who the AI is told by name; the only writes are to their chat
 * history.
 */
export const askHubAssistant = async (
  input: unknown,
): Promise<Result<AskInSessionValue, AskError>> => {
  const parsed = askRequestSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'invalid-question' }
  const app = await getSignedInAskHistory()
  if (!app) return { ok: false, error: 'signed-out' }

  // Names tell the AI who "you" is, so answers can say whose data is whose (ADR-0013).
  const { name, partner } = await getHubGreeting()
  const { timeZone, ...request } = parsed.data
  return app.ask({
    ...request,
    context: { now: new Date(), timeZone, people: { asker: name, partner } },
  })
}

const withChat = async <I>(
  schema: z.ZodType<I>,
  input: unknown,
  run: (
    app: NonNullable<Awaited<ReturnType<typeof getSignedInAskHistory>>>,
    value: I,
  ) => Promise<Result<void, AssistantHistoryError>>,
): Promise<Result<void, ChatError>> => {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'invalid-input' }
  const app = await getSignedInAskHistory()
  if (!app) return { ok: false, error: 'signed-out' }
  return run(app, parsed.data)
}

const id = z.uuid()

export const renameHubAskSession = async (sessionId: unknown, title: unknown) =>
  withChat(z.object({ sessionId: id, title: z.string() }), { sessionId, title }, (app, value) =>
    app.rename(value.sessionId, value.title),
  )

export const deleteHubAskSession = async (sessionId: unknown) =>
  withChat(id, sessionId, (app, value) => app.remove(value))

export const restoreHubAskSession = async (sessionId: unknown) =>
  withChat(id, sessionId, (app, value) => app.restore(value))
