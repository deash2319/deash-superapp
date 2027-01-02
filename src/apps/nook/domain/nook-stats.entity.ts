import type { Book } from './nook-book.entity'
import { monthOf, yearOf } from './nook-day.entity'
import type { Review } from './nook-review.entity'

export type NookStats = {
  /** Finished books, oldest first, so they pile up in the order they were read. */
  finished: Book[]
  pages: number
  /** In stars, to one decimal; null when nothing was rated. */
  averageStars: number | null
  /** Months with something finished, January first; only for one year. */
  months: { month: number; books: Book[] }[]
  /** Most read first. */
  genres: { genre: string; books: number }[]
}

const byFinishedDay = (a: Book, b: Book) =>
  (a.finishedOn ?? '').localeCompare(b.finishedOn ?? '') || a.addedAt.localeCompare(b.addedAt)

/** One person's finished books in a year, or ever when `year` is null. */
export const statsFor = (
  books: readonly Book[],
  reviews: readonly Review[],
  year: number | null,
): NookStats => {
  const finished = books
    .filter((book) => book.shelf === 'finished' && book.finishedOn !== null)
    .filter((book) => year === null || yearOf(book.finishedOn ?? '') === year)
    .sort(byFinishedDay)
  const ids = new Set(finished.map((book) => book.id))
  const ratings = reviews.flatMap(({ bookId, halfStars }) =>
    ids.has(bookId) && halfStars !== null ? [halfStars / 2] : [],
  )
  const sum = ratings.reduce((total, stars) => total + stars, 0)
  const months = year === null ? [] : Array.from({ length: 12 }, (_, month) => month)
  const counts = new Map<string, number>()
  for (const { genre } of finished) if (genre) counts.set(genre, (counts.get(genre) ?? 0) + 1)
  return {
    finished,
    pages: finished.reduce((total, book) => total + (book.pages ?? 0), 0),
    averageStars: ratings.length === 0 ? null : Math.round((sum / ratings.length) * 10) / 10,
    months: months
      .map((month) => ({
        month,
        books: finished.filter((book) => monthOf(book.finishedOn ?? '') === month),
      }))
      .filter(({ books: read }) => read.length > 0),
    genres: [...counts]
      .map(([genre, count]) => ({ genre, books: count }))
      .sort((a, b) => b.books - a.books || a.genre.localeCompare(b.genre)),
  }
}
