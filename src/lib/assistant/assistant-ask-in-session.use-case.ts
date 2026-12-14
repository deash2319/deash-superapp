import type { Result } from '@/lib/result'
import type { AiFailure } from './assistant.ports'
import type { AssistantContext, ChatTurn } from './assistant.types'
import type { AskOutcome, AssistantReply } from './assistant-ask.use-case'
import {
  MESSAGE_MAX,
  answeredTurns,
  isUnanswered,
  nextPosition,
  titleFromQuestion,
  type AssistantMessage,
} from './assistant-session.entity'
import type { AssistantHistoryRepository } from './assistant-session.repository'

/** The two-step AI answer, `askAssistant` with its AI and reads already given. */
export type Ask = (input: {
  question: string
  history: readonly ChatTurn[]
  context: AssistantContext
}) => Promise<AskOutcome>

type AskInSessionDeps = {
  history: AssistantHistoryRepository
  ask: Ask
  promptVersion: string
}

export type AskInSessionInput = {
  /** The chat to carry on; a new chat is started without one. */
  sessionId?: string
  /** Asks the chat's last question again when it never got an answer, instead of a new one. */
  retryOf?: string
  question: string
  context: AssistantContext
}

export type AskInSessionValue = {
  sessionId: string
  questionId: string
  reply: Result<AssistantReply, AiFailure>
}

const notFound = { ok: false, error: 'not-found' } as const

/** The question to answer: a new one saved now, or the chat's unanswered last one. */
const findQuestion = async (
  history: AssistantHistoryRepository,
  sessionId: string,
  messages: readonly AssistantMessage[],
  { retryOf, question }: AskInSessionInput,
): Promise<AssistantMessage | null> => {
  if (retryOf) {
    const last = messages.findLast((message) => message.role === 'user')
    return last?.id === retryOf && isUnanswered(last, messages) ? last : null
  }
  return history.addMessage({
    sessionId,
    position: nextPosition(messages),
    role: 'user',
    text: question,
    replyToId: null,
    looked: [],
  })
}

/**
 * Asks Ask a question inside a saved chat: the question is saved first, so it is kept even when
 * the AI fails, then the answer, then a record of the attempt. Earlier answered turns go with
 * the question so follow-ups make sense. A chat that is not the person's reads as not found.
 */
export const askInSession =
  ({ history, ask, promptVersion }: AskInSessionDeps) =>
  async (input: AskInSessionInput): Promise<Result<AskInSessionValue, 'not-found'>> => {
    const session = input.sessionId
      ? await history.findSession(input.sessionId)
      : await history.addSession({
          title: titleFromQuestion(input.question),
          timeZone: input.context.timeZone,
        })
    if (!session) return notFound

    const before = input.sessionId ? await history.listMessages(session.id) : []
    const question = await findQuestion(history, session.id, before, input)
    if (!question) return notFound
    const earlier = before.filter((message) => message.position < question.position)

    const { result, trace } = await ask({
      question: question.text,
      history: answeredTurns(earlier),
      context: input.context,
    })

    const answer = result.ok
      ? await history.addMessage({
          sessionId: session.id,
          position: nextPosition([...before, question]),
          role: 'assistant',
          text: result.value.text.slice(0, MESSAGE_MAX),
          replyToId: question.id,
          looked: result.value.looked,
        })
      : null

    // The record of the attempt is for looking into problems later; losing it must not cost
    // the person their answer.
    try {
      await history.addRun({
        sessionId: session.id,
        questionId: question.id,
        answerId: answer?.id ?? null,
        status: result.ok ? 'answered' : result.error,
        promptVersion,
        trace,
      })
    } catch (error) {
      console.error('assistant history: saving the attempt failed', error)
    }

    return { ok: true, value: { sessionId: session.id, questionId: question.id, reply: result } }
  }
