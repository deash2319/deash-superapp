const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Short words in a name, such as "de", say nothing about who it is and are in many others. */
const MIN_PART_LENGTH = 3

/**
 * A description with the people taken out, so that no name of yours or of a friend leaves the app
 * with it: `Dinner with Mei` becomes `Dinner with someone`.
 */
export const withoutNames = (description: string, names: readonly string[]) => {
  const parts = names.flatMap((name) =>
    name.split(/\s+/).filter((part) => part.length >= MIN_PART_LENGTH),
  )
  // Whole names first, so that one of two words goes as one.
  const all = [...new Set([...names, ...parts].map((name) => name.trim()).filter(Boolean))]
  const words = all
    .sort((a, b) => b.length - a.length)
    .map(escaped)
    .join('|')
  if (words === '') return description
  return description.replace(
    new RegExp(`(?<![\\p{L}\\p{N}])(?:${words})(?![\\p{L}\\p{N}])`, 'giu'),
    'someone',
  )
}
