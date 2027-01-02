import type { PhotoBucket } from '@/lib/photo/photo-bucket'
import type { Book } from '../domain/nook-book.entity'
import type { Goal } from '../domain/nook-goal.entity'
import type { BookList, ListBook } from '../domain/nook-list.entity'
import type { Note } from '../domain/nook-note.entity'
import type { Review } from '../domain/nook-review.entity'
import type { ReadingDayRepository } from './nook-reading-day.repository'
import type { RowRepository } from './nook-row.repository'

/** Everything Nook keeps; the container builds it in memory or on Supabase. */
export type NookRepositories = {
  books: RowRepository<Book>
  reviews: RowRepository<Review>
  notes: RowRepository<Note>
  lists: RowRepository<BookList>
  listBooks: RowRepository<ListBook>
  goals: RowRepository<Goal>
  readingDays: ReadingDayRepository
  /** Covers, as `<yyyy>/<file>.jpg` in the household's folder of `nook-covers`. */
  covers: PhotoBucket
}
