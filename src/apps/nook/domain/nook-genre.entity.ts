import type { GENRES } from './nook.constants'

type Genre = (typeof GENRES)[number]

/**
 * Words that point to each genre, the most telling first: "Fiction" is on nearly every novel, so
 * it only counts when nothing better is there.
 */
const CLUES: readonly (readonly [Genre, RegExp])[] = [
  ['Romance', /\bromance|love stories|romantic/],
  ['Science fiction', /science fiction|sci-fi|dystopia/],
  ['Fantasy', /\bfantasy|\bmagic\b|fairies|dragons/],
  ['Horror', /\bhorror|ghost stories/],
  ['Mystery', /myster|detective|\bcrime\b|murder/],
  ['Thriller', /thriller|suspense|espionage/],
  ['Historical fiction', /historical fiction|fiction, historical/],
  ['Comics', /comic|graphic novel|manga/],
  ["Children's", /juvenile|children's/],
  ['Young adult', /young adult/],
  ['Poetry', /poetry|\bpoems\b/],
  ['Memoir', /memoir|biograph/],
  ['Self-help', /self-help|self-actualization|conduct of life|habit/],
  ['Business', /business|economics|finance|leadership|management/],
  ['Cooking', /cook|recipes|baking/],
  ['Religion', /religio|christian|theology|bible|spiritual/],
  ['Travel', /travel/],
  ['Science', /\bscience|mathematics|physics|biology|nature/],
  ['Fiction', /(?<!non-?)fiction|novel/],
  ['History', /history/],
  ['Non-fiction', /nonfiction|non-fiction/],
]

/** In a catalogue's list for a novel, these say where the story is set, not what kind of book it is. */
const SETTINGS: ReadonlySet<Genre> = new Set([
  'History',
  'Science',
  'Travel',
  'Cooking',
  'Religion',
  'Business',
  'Memoir',
  'Self-help',
])

/**
 * One genre from a catalogue's subjects, or null when they say nothing useful. A subject has to
 * say it: a clue found in more subjects wins, and a tie goes to the more telling genre.
 */
export const genreFrom = (subjects: readonly string[]): Genre | null => {
  const texts = subjects.slice(0, 40).map((subject) => subject.toLowerCase())
  const isStory = texts.some(
    (text) => /fiction|novel|stories/.test(text) && !/non-?fiction/.test(text),
  )
  const scores = CLUES.map(([genre, clue], order) => ({
    genre,
    order,
    hits: texts.filter((text) => clue.test(text)).length,
  })).filter(({ genre, hits }) => hits > 0 && !(isStory && SETTINGS.has(genre)))
  const telling = scores.filter(({ genre }) => genre !== 'Fiction' && genre !== 'Non-fiction')
  const pool = telling.length > 0 ? telling : scores
  return pool.sort((a, b) => b.hits - a.hits || a.order - b.order)[0]?.genre ?? null
}
