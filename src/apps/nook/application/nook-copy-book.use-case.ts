import type { Result } from '@/lib/result'
import type { NookError } from '../domain/nook.constants'
import { isSameBook, type Book } from '../domain/nook-book.entity'
import type { NookRepositories } from './nook-repositories.repository'
import type { Clock, NewId } from './nook.ports'

type CopyBookDeps = Pick<NookRepositories, 'books'> & {
  newId: NewId
  now: Clock
  personId: string
}

/**
 * Puts the other person's book on the signed-in person's Want to read, as an entry of its own.
 * The cover's file is shared, as both are in the same household; tags stay with whoever wrote them.
 */
export const copyBook =
  ({ books, newId, now, personId }: CopyBookDeps) =>
  async (bookId: string): Promise<Result<Book, NookError>> => {
    const all = await books.list()
    const theirs = all.find((book) => book.id === bookId)
    if (!theirs) return { ok: false, error: 'not-found' }
    const isMine = (book: Book) => book.ownerId === personId && isSameBook(book, theirs)
    if (all.some(isMine)) return { ok: false, error: 'already-yours' }
    const book: Book = {
      ...theirs,
      id: newId(),
      ownerId: personId,
      shelf: 'want',
      page: 0,
      chapter: 0,
      startedOn: null,
      finishedOn: null,
      tags: [],
      addedAt: now().toISOString(),
    }
    await books.save(book)
    return { ok: true, value: book }
  }
