import type { Result } from '@/lib/result'
import type { AssistantHistoryError } from './assistant-session.entity'
import type { AssistantHistoryRepository } from './assistant-session.repository'

type RestoreSessionDeps = { history: AssistantHistoryRepository }

/** Undo for a delete: the chat comes back with all its messages. */
export const restoreSession =
  ({ history }: RestoreSessionDeps) =>
  async (id: string): Promise<Result<void, AssistantHistoryError>> =>
    (await history.setSessionDeleted(id, false))
      ? { ok: true, value: undefined }
      : { ok: false, error: 'not-found' }
