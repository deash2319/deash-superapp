/** Where a book is in someone's reading, in the order the Library shows them. */
export const SHELVES = ['reading', 'want', 'finished', 'stopped'] as const
export type Shelf = (typeof SHELVES)[number]

export const SHELF_LABELS: Record<Shelf, string> = {
  reading: 'Reading now',
  want: 'Want to read',
  finished: 'Finished',
  stopped: 'Did not finish',
}

export const FORMATS = ['kobo', 'paper'] as const
export type Format = (typeof FORMATS)[number]
export const FORMAT_LABELS: Record<Format, string> = { kobo: 'Kobo', paper: 'Paper' }

/** What a note is about. */
export const NOTE_ABOUTS = ['book', 'chapter', 'line'] as const
export type NoteAbout = (typeof NOTE_ABOUTS)[number]
export const NOTE_ABOUT_LABELS: Record<NoteAbout, string> = {
  book: 'Whole book',
  chapter: 'Chapter',
  line: 'A line',
}

/** Colours a list can have; the theme turns each name into a `--nook-list-*` token. */
export const LIST_COLOURS = ['leaf', 'rose', 'plum', 'sea', 'sun', 'clay'] as const
export type ListColour = (typeof LIST_COLOURS)[number]

/** How far the quick button moves the page. */
export const QUICK_PAGES = 10

/** Most covers offered for a book. */
export const COVERS_OFFERED = 5

/** What the goal screen suggests before someone sets their own. */
export const SUGGESTED_GOAL = 12

/** The genres shown, as people say them. Lookups bring long lists of subjects, tidied to one of these. */
export const GENRES = [
  'Romance',
  'Fantasy',
  'Science fiction',
  'Mystery',
  'Thriller',
  'Horror',
  'Historical fiction',
  'Young adult',
  "Children's",
  'Comics',
  'Poetry',
  'Memoir',
  'Self-help',
  'Business',
  'Cooking',
  'Religion',
  'Science',
  'History',
  'Travel',
  'Fiction',
  'Non-fiction',
] as const

/** Failures the screens know how to explain. */
export type NookError =
  | 'invalid-input'
  | 'not-found'
  | 'not-yours'
  | 'already-yours'
  | 'lookup-failed'
  | 'signed-out'
  | 'no-household'
