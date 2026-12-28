import { SESSIONS_LIST_MAX } from './assistant-session.entity'
import type { AssistantHistoryRepository } from './assistant-session.repository'

type ListSessionsDeps = { history: AssistantHistoryRepository }

/** The person's own past chats, most recent first. */
export const listSessions =
  ({ history }: ListSessionsDeps) =>
  () =>
    history.listSessions(SESSIONS_LIST_MAX)
