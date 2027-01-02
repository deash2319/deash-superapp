import type { Format, Shelf } from './nook.constants'
import type { Book } from './nook-book.entity'
import type { Review } from './nook-review.entity'

/** Ways to order a shelf or list. */
export const SORTS = ['newest', 'title', 'author', 'rating', 'longest'] as const
export type Sort = (typeof SORTS)[number]
export const SORT_LABELS: Record<Sort, string> = {
  newest: 'Newest first',
  title: 'Title',
  author: 'Author',
  rating: 'Best rated',
  longest: 'Longest',
}

/** What a shelf or list is narrowed to; null leaves that open. */
export type BookFilter = {
  format: Format | null
  genre: string | null
  tag: string | null
  /** Rated at least this many half stars. */
  atLeast: number | null
}

export const NO_FILTER: BookFilter = { format: null, genre: null, tag: null, atLeast: null }

export const filterCount = (filter: BookFilter) =>
  Object.values(filter).filter((value) => value !== null).length

const ratingOf = (reviews: readonly Review[], bookId: string) =>
  reviews.find((review) => review.bookId === bookId)?.halfStars ?? 0

/** When a book last mattered: the day it was finished or started, else when it was added. */
const newness = (book: Book) => book.finishedOn ?? book.startedOn ?? book.addedAt.slice(0, 10)

const surname = (author: string | null) => author?.split(' ').at(-1) ?? '\uffff'

const ORDERS: Record<Sort, (reviews: readonly Review[]) => (a: Book, b: Book) => number> = {
  newest: () => (a, b) =>
    newness(b).localeCompare(newness(a)) || b.addedAt.localeCompare(a.addedAt),
  title: () => (a, b) => a.title.localeCompare(b.title),
  author: () => (a, b) =>
    surname(a.author).localeCompare(surname(b.author)) || a.title.localeCompare(b.title),
  rating: (reviews) => (a, b) =>
    ratingOf(reviews, b.id) - ratingOf(reviews, a.id) || a.title.localeCompare(b.title),
  longest: () => (a, b) => (b.pages ?? 0) - (a.pages ?? 0) || a.title.localeCompare(b.title),
}

export const sortBooks = (books: readonly Book[], sort: Sort, reviews: readonly Review[]) =>
  [...books].sort(ORDERS[sort](reviews))

export const filterBooks = (
  books: readonly Book[],
  { format, genre, tag, atLeast }: BookFilter,
  reviews: readonly Review[],
) =>
  books.filter(
    (book) =>
      (format === null || book.format === format) &&
      (genre === null || book.genre === genre) &&
      (tag === null || book.tags.includes(tag)) &&
      (atLeast === null || ratingOf(reviews, book.id) >= atLeast),
  )

/** One shelf of one person, newest first. */
export const onThisShelf = (books: readonly Book[], shelf: Shelf) =>
  sortBooks(
    books.filter((book) => book.shelf === shelf),
    'newest',
    [],
  )
