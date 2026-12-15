import type { ThemeChoice } from '@/lib/theme/theme.entity'

/** One person in the household, as every app shows them. */
export type HubMember = { id: string; name: string; colour: string | null; isYou: boolean }

/**
 * What the hub and every app share for one request (ADR-0015): who is asking, the household's
 * members, and the asker's light/dark choice per app (`shell` for Our Hub).
 */
export type HubContext = {
  userId: string
  householdId: string
  members: HubMember[]
  themes: Partial<Record<string, ThemeChoice>>
}
