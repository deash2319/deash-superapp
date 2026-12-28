import type { Result } from '@/lib/result'
import type { AssistantHistoryError } from './assistant-session.entity'
import type { AssistantHistoryRepository } from './assistant-session.repository'

type DeleteSessionDeps = { history: AssistantHistoryRepository }

/** Takes a chat off the list; it is only marked deleted and its messages are kept (ADR-0003). */
export const deleteSession =
  ({ history }: DeleteSessionDeps) =>
  async (id: string): Promise<Result<void, AssistantHistoryError>> =>
    (await history.setSessionDeleted(id, true))
      ? { ok: true, value: undefined }
      : { ok: false, error: 'not-found' }
