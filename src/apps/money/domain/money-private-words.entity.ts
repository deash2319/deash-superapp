/** In many names and in many other words too, so alone they say nothing about who it is. */
const PARTICLES = new Set([
  'bin',
  'binte',
  'da',
  'de',
  'den',
  'der',
  'di',
  'la',
  'le',
  'van',
  'von',
])

/** Scripts that write words without spaces between them. */
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u

const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC').toLowerCase()

const wordsOf = (text: string) => text.match(/[\p{L}\p{M}]+/gu) ?? []

/** Names written without spaces, and the given name in those of three characters or more. */
const unspacedOf = (words: readonly string[]) =>
  words
    .filter((word) => UNSPACED.test(word))
    .flatMap((word) => (word.length > 2 ? [word, word.slice(1)] : [word]))
    .sort((a, b) => b.length - a.length)

/**
 * A description with the people taken out, so that no name of yours or of a friend leaves the app
 * with it: `Dinner with Mei` becomes `Dinner with someone`. Any word of a name counts, with or
 * without its accents. A nickname that is not in the name cannot be known.
 */
export const withoutNames = (description: string, names: readonly string[]) => {
  const words = names.flatMap(wordsOf)
  const spaced = new Set(words.map(fold).filter((word) => !PARTICLES.has(word)))
  const masked = unspacedOf(words)
    .reduce((text, name) => text.replaceAll(name, 'someone'), description)
    .replace(/[\p{L}\p{M}]+/gu, (word) => (spaced.has(fold(word)) ? 'someone' : word))
  // A first and a last name are one person.
  return masked.replace(/someone(?:\s+someone)+/g, 'someone')
}
