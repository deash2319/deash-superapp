import 'server-only'
import { connection } from 'next/server'
import { cache } from 'react'
import { getSignedInUserId } from '@/lib/auth/signed-in-user'
import { getViewer } from '@/lib/auth/viewer'
import { createClient } from '@/lib/supabase/server'
import type { HubContext, HubMember } from './hub-context.entity'
import { findHubMembers, findThemeChoices } from './hub-context.supabase-repository'

const message = (error: unknown) => (error instanceof Error ? error.message : error)

/** A missing theme choice only means the phone's setting is used, so it never drops the members. */
const themesOrNone = (read: Promise<HubContext['themes']>) =>
  read.catch((error: unknown) => {
    console.error('getHubContext: theme choices failed', message(error))
    return {}
  })

/**
 * The members and the asker's theme choices, read once per request and shared by the hub and
 * every app (ADR-0015). Null when nobody is signed in, they have no household, or finding the
 * household or the members failed: this is decoration around an app's own data, so it never
 * throws and never stops an app from opening. A failed theme read gives no saved choices.
 */
export const getHubContext = cache(async (): Promise<HubContext | null> => {
  // The Supabase client reads the clock as it starts; tell Next this is per request.
  await connection()
  try {
    const viewer = await getViewer()
    if (!viewer.ok) return null
    const { client, userId, householdId } = viewer.value
    const [members, themes] = await Promise.all([
      findHubMembers(client, userId),
      themesOrNone(findThemeChoices(client, userId)),
    ])
    return { userId, householdId, members, themes }
  } catch (error) {
    console.error('getHubContext failed', message(error))
    return null
  }
})

export type HubGreeting = { name: string | null; partner: string | null }

const greetingFrom = (members: HubMember[]): HubGreeting => ({
  name: members.find((member) => member.isYou)?.name ?? null,
  partner: members.find((member) => !member.isYou)?.name ?? null,
})

const nobody: HubGreeting = { name: null, partner: null }

/**
 * Names for the hub's greeting and for Ask. From the hub context when there is one; someone
 * signed in but in no household is still greeted by their own name. Never throws.
 */
export const getHubGreeting = async (): Promise<HubGreeting> => {
  const hub = await getHubContext()
  if (hub) return greetingFrom(hub.members)
  try {
    const userId = await getSignedInUserId()
    if (!userId) return nobody
    return greetingFrom(await findHubMembers(await createClient(), userId))
  } catch (error) {
    console.error('getHubGreeting failed', message(error))
    return nobody
  }
}
