import { z } from 'zod'
import { ASSISTANT_ROLES } from './assistant.constants'
import type { ChatTurn } from './assistant.types'

/** Longest title made from a first question; a title the person types may be up to 80. */
export const TITLE_FROM_QUESTION_MAX = 60
export const TITLE_MAX = 80

/** Longest saved message; the table refuses more. Answers are far shorter in practice. */
export const MESSAGE_MAX = 4000

/** Most chats shown in the list of past chats. */
export const SESSIONS_LIST_MAX = 50

/** A read shown under an answer. */
export type LookedRead = { id: string; label: string }

/** One chat as the list of past chats shows it. */
export type AssistantSession = {
  id: string
  title: string
  messageCount: number
  lastMessageAt: Date
}

/** One saved turn of a chat. Questions have no `replyToId`; answers name their question. */
export type AssistantMessage = {
  id: string
  position: number
  role: (typeof ASSISTANT_ROLES)[number]
  text: string
  replyToId: string | null
  looked: readonly LookedRead[]
  createdAt: Date
}

/** A chat opened again: its details and every message, in order. */
export type AssistantSessionDetail = {
  session: AssistantSession
  messages: AssistantMessage[]
}

/** Expected failures when working with saved chats. */
export type AssistantHistoryError = 'not-found' | 'invalid-input'

export const sessionTitleSchema = z.string().trim().min(1).max(TITLE_MAX)

/**
 * A chat's first title: its first question on one line, cut at a word near the limit so the
 * list stays one line per chat.
 */
export const titleFromQuestion = (question: string) => {
  const line = question.replace(/\s+/g, ' ').trim()
  if (line.length <= TITLE_FROM_QUESTION_MAX) return line
  const cut = line.slice(0, TITLE_FROM_QUESTION_MAX - 1)
  const lastSpace = cut.lastIndexOf(' ')
  const head = lastSpace > TITLE_FROM_QUESTION_MAX / 2 ? cut.slice(0, lastSpace) : cut
  return `${head.trimEnd()}…`
}

const byPosition = (a: AssistantMessage, b: AssistantMessage) => a.position - b.position

/** Ids of questions that have an answer. */
const answeredIds = (messages: readonly AssistantMessage[]) =>
  new Set(messages.flatMap((message) => (message.replyToId ? [message.replyToId] : [])))

/** Whether a saved question never got an answer, so the screen offers to try it again. */
export const isUnanswered = (message: AssistantMessage, messages: readonly AssistantMessage[]) =>
  message.role === 'user' && !answeredIds(messages).has(message.id)

/**
 * The earlier turns sent with a new question: each answered question with its answer, in
 * order. Questions that never got an answer are left out, as the screen always did.
 */
export const answeredTurns = (messages: readonly AssistantMessage[]): ChatTurn[] => {
  const sorted = messages.toSorted(byPosition)
  const answers = new Map(
    sorted.flatMap((message) => (message.replyToId ? [[message.replyToId, message]] : [])),
  )
  return sorted.flatMap((message) => {
    if (message.role !== 'user') return []
    const answer = answers.get(message.id)
    return answer
      ? [
          { role: 'user' as const, text: message.text },
          { role: 'assistant' as const, text: answer.text },
        ]
      : []
  })
}

/** The place for the next message in a chat. */
export const nextPosition = (messages: readonly AssistantMessage[]) =>
  messages.reduce((highest, message) => Math.max(highest, message.position), 0) + 1
