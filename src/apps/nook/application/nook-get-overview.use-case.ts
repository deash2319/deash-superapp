import type { Book } from '../domain/nook-book.entity'
import type { Goal } from '../domain/nook-goal.entity'
import type { BookList, ListBook } from '../domain/nook-list.entity'
import type { Note } from '../domain/nook-note.entity'
import type { Review } from '../domain/nook-review.entity'
import type { ReadingDay } from '../domain/nook-streak.entity'
import type { NookRepositories } from './nook-repositories.repository'

/** Everything the screens show: both libraries, as far as the reader may see them. */
export type NookOverview = {
  /** Who is reading this; the other rows are the other person's. */
  personId: string
  books: Book[]
  reviews: Review[]
  notes: Note[]
  lists: BookList[]
  listBooks: ListBook[]
  goals: Goal[]
  readingDays: ReadingDay[]
}

/** Reads both libraries with an address for every cover; covers are signed in one call. */
export const getOverview =
  ({ covers, ...rows }: NookRepositories, personId: string) =>
  async (): Promise<NookOverview> => {
    const [books, reviews, notes, lists, listBooks, goals, readingDays] = await Promise.all([
      rows.books.list(),
      rows.reviews.list(),
      rows.notes.list(),
      rows.lists.list(),
      rows.listBooks.list(),
      rows.goals.list(),
      rows.readingDays.list(),
    ])
    const paths = books.flatMap(({ cover }) => (cover.path ? [cover.path] : []))
    const signed = paths.length > 0 ? await covers.urlsFor(paths) : {}
    // What was written about a removed book stays saved, for Undo, but is not shown.
    const shown = new Set(books.map((book) => book.id))
    const isShown = ({ bookId }: { bookId: string }) => shown.has(bookId)
    return {
      personId,
      books: books.map((book) => ({
        ...book,
        coverSrc: book.cover.path ? (signed[book.cover.path] ?? null) : book.cover.url,
      })),
      reviews: reviews.filter(isShown),
      notes: notes.filter(isShown),
      lists,
      listBooks: listBooks.filter(isShown),
      goals,
      readingDays,
    }
  }
