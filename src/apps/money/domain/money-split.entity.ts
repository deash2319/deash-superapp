import type { SplitChoice, SplitMode } from './money.constants'

/**
 * Who covers how much of a shared bill: `personId` covers `percent`, the other person the rest.
 * It names a person rather than "whoever paid", so 65/35 means the same whoever pays (ADR-0022).
 */
export type PersonSplit = { personId: string; percent: number }

/** What a category without its own split uses. */
export const EVEN_PERCENT = 50

/** Two decimals at most, so 100 − 64.35 is 35.65 and not 35.650000000000006. */
export const roundPercent = (percent: number) => Math.round(percent * 100) / 100

export const isSplitPercent = (percent: number) =>
  Number.isFinite(percent) && percent >= 0 && percent <= 100 && roundPercent(percent) === percent

/** Reads a typed percentage: "65", "65%", "62.5". Null unless it is 0 to 100 with ≤ 2 decimals. */
export const toPercent = (input: string): number | null => {
  const match = /^(\d{1,3}(?:\.\d{0,2})?|\.\d{1,2})\s*%?$/.exec(input.trim())
  if (!match) return null
  const percent = Number(match[1])
  return isSplitPercent(percent) ? percent : null
}

/** `65` → `65%`, `62.5` → `62.5%`. */
export const formatPercent = (percent: number) => `${percent}%`

/** The rest of the bill: what the other person covers when one covers `percent`. */
export const restOf = (percent: number) => roundPercent(100 - percent)

/** How much of a bill one person covers; an even share when no split was set. */
export const percentFor = (split: PersonSplit | null, personId: string) => {
  if (split === null) return EVEN_PERCENT
  return split.personId === personId ? split.percent : restOf(split.percent)
}

/** What the person who didn't pay covers, and so owes the one who did. */
export const otherPercentOf = (split: PersonSplit, paidBy: string) =>
  split.personId === paidBy ? restOf(split.percent) : split.percent

/**
 * A percentage of a bill in whole cents. A part of a cent stays with the payer, as in an even
 * split, so nobody is ever asked for more than their share. The sum is done in whole hundredths
 * of a percent, and the database checks it with the same rule.
 */
export const owedByPercent = (amountCents: number, percent: number) => {
  const parts = amountCents * Math.round(percent * 100)
  return (parts - (parts % 10_000)) / 10_000
}

/** The stored split mode for a choice in the form, which names people instead of the payer. */
export const splitModeFor = (
  choice: SplitChoice,
  { paidBy, meId }: { paidBy: string; meId: string },
): SplitMode => {
  if (choice === 'all-me') return paidBy === meId ? 'all-mine' : 'all-theirs'
  if (choice === 'all-partner') return paidBy === meId ? 'all-theirs' : 'all-mine'
  return choice
}

/** The choice that shows a saved split again, from the signed-in person's side. */
export const splitChoiceFor = (
  mode: SplitMode,
  { paidBy, meId }: { paidBy: string; meId: string },
): SplitChoice => {
  if (mode === 'all-mine') return paidBy === meId ? 'all-me' : 'all-partner'
  if (mode === 'all-theirs') return paidBy === meId ? 'all-partner' : 'all-me'
  return mode
}
