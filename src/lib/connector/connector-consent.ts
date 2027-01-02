import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { isClaudeCallback } from './connector-origins'

/** What the consent page shows: who asks, or where to go when this was settled before. */
export type ConsentRequest =
  | { kind: 'ask'; id: string; clientName: string; email: string }
  | { kind: 'settled'; redirectTo: string }
  | { kind: 'refused' }

/**
 * Looks up a request to connect, for the person signed in. Only Claude's own address may be sent
 * back to, whoever registered it.
 */
export const readConsentRequest = async (id: string): Promise<ConsentRequest> => {
  const client = await createClient()
  const { data, error } = await client.auth.oauth.getAuthorizationDetails(id)
  if (error || !data) return { kind: 'refused' }
  if (!('authorization_id' in data)) {
    return isClaudeCallback(data.redirect_url)
      ? { kind: 'settled', redirectTo: data.redirect_url }
      : { kind: 'refused' }
  }
  if (!isClaudeCallback(data.redirect_uri)) return { kind: 'refused' }
  return { kind: 'ask', id, clientName: data.client.name, email: data.user.email }
}

/** Allows or refuses a request and gives the address to go back to; null when it is not Claude's. */
export const settleConsent = async (id: string, isAllowed: boolean): Promise<string | null> => {
  // Checked again here: the form could be sent without the page having been shown.
  if ((await readConsentRequest(id)).kind !== 'ask') return null
  const { oauth } = (await createClient()).auth
  const options = { skipBrowserRedirect: true }
  const { data, error } = isAllowed
    ? await oauth.approveAuthorization(id, options)
    : await oauth.denyAuthorization(id, options)
  return !error && data && isClaudeCallback(data.redirect_url) ? data.redirect_url : null
}
