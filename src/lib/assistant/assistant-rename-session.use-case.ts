import type { Result } from '@/lib/result'
import { sessionTitleSchema, type AssistantHistoryError } from './assistant-session.entity'
import type { AssistantHistoryRepository } from './assistant-session.repository'

type RenameSessionDeps = { history: AssistantHistoryRepository }

/** Gives a chat a title the person chose. */
export const renameSession =
  ({ history }: RenameSessionDeps) =>
  async (id: string, title: string): Promise<Result<void, AssistantHistoryError>> => {
    const parsed = sessionTitleSchema.safeParse(title)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    return (await history.renameSession(id, parsed.data))
      ? { ok: true, value: undefined }
      : { ok: false, error: 'not-found' }
  }
