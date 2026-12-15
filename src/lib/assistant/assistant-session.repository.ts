import type { AiFailure } from './assistant.ports'
import type { AskTrace } from './assistant-ask.use-case'
import type { AssistantMessage, AssistantSession, LookedRead } from './assistant-session.entity'

/** A new chat: its first title and the asker's time zone. */
export type SessionDraft = { title: string; timeZone: string }

/** A new message in a chat. Questions have no `replyToId` and nothing under `looked`. */
export type MessageDraft = {
  sessionId: string
  position: number
  role: AssistantMessage['role']
  text: string
  replyToId: string | null
  looked: readonly LookedRead[]
}

/** One attempt at answering a question, kept so a failure can be looked into later. */
export type RunDraft = {
  sessionId: string
  questionId: string
  /** Set only when the attempt produced an answer. */
  answerId: string | null
  status: 'answered' | AiFailure
  promptVersion: string
  trace: AskTrace
}

/**
 * Where the signed-in person's own chats with Ask are kept. Each person sees only theirs
 * (ADR-0014); reads skip deleted chats.
 */
export type AssistantHistoryRepository = {
  /** Live chats, most recent first. */
  listSessions: (limit: number) => Promise<AssistantSession[]>
  findSession: (id: string) => Promise<AssistantSession | null>
  /** Every message of a chat, in order. */
  listMessages: (sessionId: string) => Promise<AssistantMessage[]>
  addSession: (draft: SessionDraft) => Promise<AssistantSession>
  addMessage: (draft: MessageDraft) => Promise<AssistantMessage>
  addRun: (run: RunDraft) => Promise<void>
  /** A title the person typed; false when the chat is not there. */
  renameSession: (id: string, title: string) => Promise<boolean>
  /** Deletes the chat softly (ADR-0003), or brings it back for Undo; false when not there. */
  setSessionDeleted: (id: string, isDeleted: boolean) => Promise<boolean>
}
