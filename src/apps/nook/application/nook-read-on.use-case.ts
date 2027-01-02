import type { Result } from '@/lib/result'
import type { NookError } from '../domain/nook.constants'
import {
  moveSchema,
  onShelf,
  progressSchema,
  readTo,
  type Book,
  type MoveInput,
  type ProgressInput,
} from '../domain/nook-book.entity'
import { findOwn } from './nook-find-own'
import type { NookRepositories } from './nook-repositories.repository'

type ReadOnDeps = Pick<NookRepositories, 'books' | 'readingDays'> & { personId: string }

/**
 * Saves where someone is in a book and counts the day towards their streak. A book not being read
 * yet moves to Reading now. Reaching the last page does not finish it: that asks for a rating.
 */
export const setProgress =
  ({ books, readingDays, personId }: ReadOnDeps) =>
  async (input: ProgressInput): Promise<Result<Book, NookError>> => {
    const parsed = progressSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { bookId, ...place } = parsed.data
    const found = await findOwn(books, bookId, personId)
    if (!found.ok) return found
    const before = found.value
    if (before.pages !== null && place.page > before.pages) {
      return { ok: false, error: 'invalid-input' }
    }
    const book = readTo(before, place)
    await books.save(book)
    // Only reading on counts; correcting a page backwards is not a day read.
    if (place.page > before.page || place.chapter > before.chapter) {
      await readingDays.mark(place.today)
    }
    return { ok: true, value: book }
  }

/** Puts a book on Want to read, Reading now or Did not finish. */
export const moveBook =
  ({ books, personId }: Omit<ReadOnDeps, 'readingDays'>) =>
  async (input: MoveInput): Promise<Result<Book, NookError>> => {
    const parsed = moveSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { bookId, shelf, today } = parsed.data
    const found = await findOwn(books, bookId, personId)
    if (!found.ok) return found
    const book = onShelf(found.value, shelf, today)
    await books.save(book)
    return { ok: true, value: book }
  }
