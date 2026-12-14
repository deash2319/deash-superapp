import type { AssistantMessage, AssistantSession } from './assistant-session.entity'
import type { AssistantHistoryRepository, RunDraft } from './assistant-session.repository'

type StoredSession = { session: AssistantSession; isDeleted: boolean; timeZone: string }

/** A message with the chat it belongs to. */
export type StoredMessage = { sessionId: string; message: AssistantMessage }

type MemoryOptions = {
  seed?: readonly AssistantSession[]
  messages?: readonly StoredMessage[]
  /** Makes ids; tests pass a counter so ids are known ahead. */
  newId?: () => string
  now?: () => Date
}

/** Chats held in memory: the fake for use-case tests. Mirrors the table's trigger and keys. */
export const createMemoryAssistantHistoryRepository = ({
  seed = [],
  messages: seedMessages = [],
  newId = () => crypto.randomUUID(),
  now = () => new Date(),
}: MemoryOptions = {}) => {
  const sessions = new Map<string, StoredSession>(
    seed.map((session) => [session.id, { session, isDeleted: false, timeZone: 'UTC' }]),
  )
  const messages: StoredMessage[] = [...seedMessages]
  const runs: RunDraft[] = []

  const live = (id: string) => {
    const stored = sessions.get(id)
    return stored && !stored.isDeleted ? stored : undefined
  }

  const repository: AssistantHistoryRepository = {
    listSessions: async (limit) =>
      [...sessions.values()]
        .filter((stored) => !stored.isDeleted)
        .map((stored) => stored.session)
        .toSorted((a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime())
        .slice(0, limit),
    findSession: async (id) => live(id)?.session ?? null,
    listMessages: async (sessionId) =>
      messages
        .filter((stored) => stored.sessionId === sessionId)
        .map((stored) => stored.message)
        .toSorted((a, b) => a.position - b.position),
    addSession: async ({ title, timeZone }) => {
      const session = { id: newId(), title, messageCount: 0, lastMessageAt: now() }
      sessions.set(session.id, { session, isDeleted: false, timeZone })
      return session
    },
    addMessage: async ({ sessionId, position, role, text, replyToId, looked }) => {
      const stored = sessions.get(sessionId)
      if (!stored) throw new Error('assistant history: chat not found')
      if (messages.some((m) => m.sessionId === sessionId && m.message.position === position)) {
        throw new Error('assistant history: position taken')
      }
      const message = { id: newId(), position, role, text, replyToId, looked, createdAt: now() }
      messages.push({ sessionId, message })
      // Same as the database trigger: the chat moves to the top and counts the message.
      stored.session = {
        ...stored.session,
        messageCount: stored.session.messageCount + 1,
        lastMessageAt: message.createdAt,
      }
      return message
    },
    addRun: async (run) => {
      runs.push(run)
    },
    renameSession: async (id, title) => {
      const stored = live(id)
      if (!stored) return false
      stored.session = { ...stored.session, title }
      return true
    },
    setSessionDeleted: async (id, isDeleted) => {
      const stored = sessions.get(id)
      if (!stored || stored.isDeleted === isDeleted) return false
      stored.isDeleted = isDeleted
      return true
    },
  }

  return { ...repository, runs: () => [...runs] }
}
