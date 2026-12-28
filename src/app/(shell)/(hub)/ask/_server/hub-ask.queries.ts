import 'server-only'
import { assistantSources } from '@/apps/assistant-sources'
import { askAssistant } from '@/lib/assistant/assistant-ask.use-case'
import { createSupabaseAssistantHistoryContainer } from '@/lib/assistant/assistant.container'
import { getViewer } from '@/lib/auth/viewer'
import { hubAssistantAi } from './hub-assistant.ai'

const ask = askAssistant({ ai: hubAssistantAi, sources: assistantSources })

/**
 * Ask with saved chats for this request, acting as the signed-in person so row-level security
 * keeps each person's chats to themselves. Null when nobody is signed in or they have no
 * household: an action must never trust that the proxy checked.
 */
export const getSignedInAskHistory = async () => {
  const viewer = await getViewer()
  return viewer.ok ? createSupabaseAssistantHistoryContainer(viewer.value, ask) : null
}

/** The signed-in person's past chats, or none when nobody is signed in. */
export const listHubAskSessions = async () => (await getSignedInAskHistory())?.list() ?? []

/** One past chat of the signed-in person; anyone else's reads as not found. */
export const openHubAskSession = async (id: string) => {
  const app = await getSignedInAskHistory()
  return app ? app.open(id) : ({ ok: false, error: 'not-found' } as const)
}
