import type { ThemeChoice } from '@/lib/theme/theme.entity'

/** One person in the household, as every app shows them. */
export type HubMember = { id: string; name: string; colour: string | null; isYou: boolean }

/**
 * What the hub and every app share for one request (ADR-0015): who is asking, the household's
 * members, and how the asker sees each app: light or dark (`shell` for Our Hub), and the colours
 * they picked in an app that lets them.
 */
export type HubContext = {
  userId: string
  householdId: string
  members: HubMember[]
  themes: Partial<Record<string, ThemeChoice>>
  /** As saved, by app: only the app itself knows which parts and colours it has. */
  accents: Partial<Record<string, unknown>>
}

export type HubLooks = Pick<HubContext, 'themes' | 'accents'>
