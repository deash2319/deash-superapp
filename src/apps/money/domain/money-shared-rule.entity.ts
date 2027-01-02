/**
 * "Bills that start with this go in that category", remembered for both of you when one of you
 * changes a category that the sorting chose. Us only.
 */
export type SharedCategoryRule = {
  /** Lower-case words, as `ruleWords` gives them. */
  match: string
  categoryId: string
}

/** A bill's description as words to remember: lower case, without numbers and signs. */
export const ruleWords = (description: string) =>
  (description.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []).join(' ')

/**
 * The category remembered for a description, or null. A rule counts for a bill that says the same
 * or starts with it, as `ntuc` does for `NTUC weekly`; the longest one wins. It has to be at the
 * start, or `dinner` would also take `Ramen dinner`.
 */
export const rememberedCategory = (
  rules: readonly SharedCategoryRule[],
  description: string,
): string | null => {
  const words = ruleWords(description)
  const fitting = rules
    .filter(({ match }) => match !== '' && `${words} `.startsWith(`${match} `))
    .sort((a, b) => b.match.length - a.match.length)
  return fitting[0]?.categoryId ?? null
}
