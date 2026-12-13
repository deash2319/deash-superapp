/**
 * "Always put this merchant in this category". Made when you pick a category and tick
 * "do this for every <merchant>", then used on every new and imported charge. Private, like Mine.
 */
export type MerchantRule = {
  id: string
  ownerId: string
  /** Lower-case words that must appear in the charge's description. */
  match: string
  categoryId: string
}

/** Words on card statements that say nothing about the merchant. */
const NOISE = new Set(['sg', 'sgp', 'sgd', 'singapore', 'pte', 'ltd', 'the', 'www', 'com', 'co'])

/** Lower-case words only, with card-statement noise (digits, symbols, "SINGAPORE SG") left out. */
export const normaliseDescription = (description: string) =>
  description
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .split(' ')
    .filter((word) => word.length > 1 && !NOISE.has(word))
    .join(' ')

/**
 * The part of a description a rule remembers: its first two meaningful words.
 * `GRAB* A-6XYZ SINGAPORE SG` → `grab`, `FAIRPRICE FINEST BT TIMAH` → `fairprice finest`.
 */
export const merchantKey = (description: string) =>
  normaliseDescription(description).split(' ').slice(0, 2).join(' ')

/** The category the longest matching rule gives a description, or null when none match. */
export const categoryByRules = (rules: readonly MerchantRule[], description: string) => {
  const words = ` ${normaliseDescription(description)} `
  const match = rules
    .filter((rule) => rule.match !== '' && words.includes(` ${rule.match} `))
    .sort((a, b) => b.match.length - a.match.length)[0]
  return match?.categoryId ?? null
}
