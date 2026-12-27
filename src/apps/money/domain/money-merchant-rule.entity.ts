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

/**
 * Lower-case words only, with card-statement noise (digits, symbols, "SINGAPORE SG") left out.
 * A statement line's `sourceRef` is made from this, so changing what it gives would import old
 * statements a second time.
 */
export const normaliseDescription = (description: string) =>
  description
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .split(' ')
    .filter((word) => word.length > 1 && !NOISE.has(word))
    .join(' ')

/**
 * A description without booking codes and branch numbers, which change with every charge:
 * `GRAB* A-6XYZ SINGAPORE SG` → `grab`. The first word is the merchant's own name, so it only
 * loses its digits (`MCDONALDS123 ORCHARD` → `mcdonalds orchard`).
 */
const merchantWords = (description: string) => {
  const [name = '', ...rest] = description
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => /[a-z]/.test(word))
  return normaliseDescription([name, ...rest.filter((word) => !/[0-9]/.test(word))].join(' '))
}

/**
 * The part of a description a rule remembers: its first two meaningful words.
 * `GRAB* A-6XYZ SINGAPORE SG` → `grab`, `FAIRPRICE FINEST BT TIMAH` → `fairprice finest`.
 */
export const merchantKey = (description: string) =>
  merchantWords(description).split(' ').slice(0, 2).join(' ')

/** The category the longest matching rule gives a description, or null when none match. */
export const categoryByRules = (rules: readonly MerchantRule[], description: string) => {
  // Rules saved before booking codes were left out still hold the letters of one, so look there too.
  const texts = [merchantWords(description), normaliseDescription(description)]
  const match = rules
    .filter(
      (rule) => rule.match !== '' && texts.some((text) => ` ${text} `.includes(` ${rule.match} `)),
    )
    .sort((a, b) => b.match.length - a.match.length)[0]
  return match?.categoryId ?? null
}
