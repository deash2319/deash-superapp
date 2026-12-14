import 'server-only'
import { assistantSources } from '@/apps/assistant-sources'
import { askAssistant } from '@/lib/assistant/assistant-ask.use-case'
import { createSupabaseAssistantHistoryContainer } from '@/lib/assistant/assistant.container'
import { findAssistantHouseholdId } from '@/lib/assistant/assistant-session.supabase-repository'
import { getSignedInUserId } from '@/lib/auth/signed-in-user'
import { createClient } from '@/lib/supabase/server'
import { hubAssistantAi } from './hub-assistant.ai'

const ask = askAssistant({ ai: hubAssistantAi, sources: assistantSources })

/**
 * Ask with saved chats for this request, acting as the signed-in person so row-level security
 * keeps each person's chats to themselves. Null when nobody is signed in or they have no
 * household: an action must never trust that the proxy checked.
 */
export const getSignedInAskHistory = async () => {
  const userId = await getSignedInUserId()
  if (!userId) return null
  const client = await createClient()
  const householdId = await findAssistantHouseholdId(client, userId)
  if (!householdId) return null
  return createSupabaseAssistantHistoryContainer({ client, householdId, userId }, ask)
}

/** The signed-in person's past chats, or none when nobody is signed in. */
export const listHubAskSessions = async () => (await getSignedInAskHistory())?.list() ?? []

/** One past chat of the signed-in person; anyone else's reads as not found. */
export const openHubAskSession = async (id: string) => {
  const app = await getSignedInAskHistory()
  return app ? app.open(id) : ({ ok: false, error: 'not-found' } as const)
}
