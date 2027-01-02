import type { Result } from '@/lib/result'
import type { NookError } from '../domain/nook.constants'
import type { Book } from '../domain/nook-book.entity'
import { finishSchema, type FinishInput, type Review } from '../domain/nook-review.entity'
import { findOwn } from './nook-find-own'
import type { NookRepositories } from './nook-repositories.repository'
import type { NewId } from './nook.ports'

type FinishBookDeps = Pick<NookRepositories, 'books' | 'reviews' | 'readingDays'> & {
  newId: NewId
  personId: string
}

/**
 * Finishes a book with its day, rating and a line about it, or changes those later. The day counts
 * towards the streak. The review is saved first: if the second save fails, the book is simply not
 * finished yet and doing it again repairs both.
 */
export const finishBook =
  ({ books, reviews, readingDays, newId, personId }: FinishBookDeps) =>
  async (input: FinishInput): Promise<Result<Book, NookError>> => {
    const parsed = finishSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { bookId, finishedOn, halfStars, line, isHidden } = parsed.data
    const found = await findOwn(books, bookId, personId)
    if (!found.ok) return found
    const earlier = (await reviews.list()).find(
      (review) => review.bookId === bookId && review.ownerId === personId,
    )
    const review: Review = {
      id: earlier?.id ?? newId(),
      ownerId: personId,
      bookId,
      halfStars,
      line,
      isHidden,
    }
    if (earlier || halfStars !== null || line !== null) await reviews.save(review)
    const book: Book = {
      ...found.value,
      shelf: 'finished',
      finishedOn,
      page: found.value.pages ?? found.value.page,
    }
    await books.save(book)
    await readingDays.mark(finishedOn)
    return { ok: true, value: book }
  }
