/** Rows for Nook's own tests. */
import type { Book } from './nook-book.entity'

export const ME = '11111111-1111-4111-8111-111111111111'
export const THEM = '22222222-2222-4222-8222-222222222222'

/** An id for a test row, the same each time: `id(1)`. */
export const id = (at: number) => `00000000-0000-4000-8000-${String(at).padStart(12, '0')}`

/** A book on Want to read, with only what a test is about changed. */
export const aBook = (changes: Partial<Book> = {}): Book => ({
  id: id(1),
  ownerId: ME,
  title: 'Tidewater',
  author: 'R. Lane',
  pages: 300,
  genre: null,
  format: 'paper',
  shelf: 'want',
  page: 0,
  chapter: 0,
  startedOn: null,
  finishedOn: null,
  tags: [],
  cover: { path: null, url: null, colour: null, ink: null },
  addedAt: '2027-01-01T00:00:00.000Z',
  ...changes,
})
