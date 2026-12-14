import { askInSession, type Ask } from './assistant-ask-in-session.use-case'
import { PROMPT_VERSION } from './assistant-prompts'
import type { AssistantHistoryRepository } from './assistant-session.repository'
import {
  createSupabaseAssistantHistoryRepository,
  type AssistantHistoryDb,
} from './assistant-session.supabase-repository'
import { deleteSession } from './assistant-delete-session.use-case'
import { listSessions } from './assistant-list-sessions.use-case'
import { openSession } from './assistant-open-session.use-case'
import { renameSession } from './assistant-rename-session.use-case'
import { restoreSession } from './assistant-restore-session.use-case'

/** Ask with saved chats: every use case wired to one store of chats and one AI. */
export const createAssistantHistoryContainer = (history: AssistantHistoryRepository, ask: Ask) => ({
  ask: askInSession({ history, ask, promptVersion: PROMPT_VERSION }),
  list: listSessions({ history }),
  open: openSession({ history }),
  rename: renameSession({ history }),
  remove: deleteSession({ history }),
  restore: restoreSession({ history }),
})

export type AssistantHistoryContainer = ReturnType<typeof createAssistantHistoryContainer>

/**
 * The real thing, built on the server for one request and acting as the signed-in person, so
 * row-level security keeps each person's chats to themselves.
 */
export const createSupabaseAssistantHistoryContainer = (db: AssistantHistoryDb, ask: Ask) =>
  createAssistantHistoryContainer(createSupabaseAssistantHistoryRepository(db), ask)
