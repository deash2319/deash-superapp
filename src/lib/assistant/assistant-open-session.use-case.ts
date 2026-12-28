import type { Result } from '@/lib/result'
import type { AssistantHistoryError, AssistantSessionDetail } from './assistant-session.entity'
import type { AssistantHistoryRepository } from './assistant-session.repository'

type OpenSessionDeps = { history: AssistantHistoryRepository }

/** A past chat with every message, to read or carry on. */
export const openSession =
  ({ history }: OpenSessionDeps) =>
  async (id: string): Promise<Result<AssistantSessionDetail, AssistantHistoryError>> => {
    const session = await history.findSession(id)
    if (!session) return { ok: false, error: 'not-found' }
    return { ok: true, value: { session, messages: await history.listMessages(id) } }
  }
