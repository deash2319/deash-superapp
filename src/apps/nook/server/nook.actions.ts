'use server'

import { z } from 'zod'
import {
  fetchCoverPicture,
  findCatalogueCovers,
  isCoverAddress,
  searchCatalogues,
} from '@/integrations/books/books'
import { getViewer } from '@/lib/auth/viewer'
import type { Result } from '@/lib/result'
import type { NookOverview } from '../application/nook-get-overview.use-case'
import { findCovers, searchBooks } from '../application/nook-look-up.use-case'
import { REMOVABLE, type Removable } from '../application/nook-remove.use-case'
import type { SaveBookInput } from '../application/nook-save-book.use-case'
import type { SaveListInput } from '../application/nook-save-list.use-case'
import type { SaveNoteInput } from '../application/nook-save-note.use-case'
import type { BookCatalogue, CatalogueBook } from '../application/nook.ports'
import type { NookError } from '../domain/nook.constants'
import type { Book, MoveInput, ProgressInput } from '../domain/nook-book.entity'
import { genreFrom } from '../domain/nook-genre.entity'
import type { Goal, GoalInput } from '../domain/nook-goal.entity'
import type { BookList, BookListsInput } from '../domain/nook-list.entity'
import type { FoundBook, FoundCover } from '../domain/nook-lookup.entity'
import type { Note } from '../domain/nook-note.entity'
import type { FinishInput } from '../domain/nook-review.entity'
import type { NookContainer } from './nook.container'
import { openNook } from './nook.queries'

/** Runs one use case for whoever is signed in. Each use case checks its own input with zod. */
const withNook = async <T>(
  run: (app: NookContainer) => Promise<Result<T, NookError>>,
): Promise<Result<T, NookError>> => {
  const app = await openNook()
  return app.ok ? run(app.value) : app
}

export const getNookOverviewAction = async (): Promise<Result<NookOverview, NookError>> =>
  withNook(async (app) => ({ ok: true, value: await app.getOverview() }))

export const saveBookAction = async (input: SaveBookInput): Promise<Result<Book, NookError>> =>
  withNook((app) => app.saveBook(input))

const idSchema = z.uuid()

export const copyBookAction = async (bookId: string): Promise<Result<Book, NookError>> =>
  idSchema.safeParse(bookId).success
    ? withNook((app) => app.copyBook(bookId))
    : { ok: false, error: 'invalid-input' }

export const setProgressAction = async (input: ProgressInput): Promise<Result<Book, NookError>> =>
  withNook((app) => app.setProgress(input))

export const moveBookAction = async (input: MoveInput): Promise<Result<Book, NookError>> =>
  withNook((app) => app.moveBook(input))

export const finishBookAction = async (input: FinishInput): Promise<Result<Book, NookError>> =>
  withNook((app) => app.finishBook(input))

export const saveNoteAction = async (input: SaveNoteInput): Promise<Result<Note, NookError>> =>
  withNook((app) => app.saveNote(input))

export const saveListAction = async (input: SaveListInput): Promise<Result<BookList, NookError>> =>
  withNook((app) => app.saveList(input))

export const setBookListsAction = async (input: BookListsInput): Promise<Result<void, NookError>> =>
  withNook((app) => app.setBookLists(input))

export const saveGoalAction = async (input: GoalInput): Promise<Result<Goal, NookError>> =>
  withNook((app) => app.saveGoal(input))

const removalSchema = z.tuple([z.enum(REMOVABLE), idSchema])

/** Takes away a book, note or list; the row is only marked deleted (ADR-0003). */
export const removeAction = async (
  kind: Removable,
  id: string,
): Promise<Result<void, NookError>> =>
  removalSchema.safeParse([kind, id]).success
    ? withNook((app) => app.remove(kind, id))
    : { ok: false, error: 'invalid-input' }

/** Puts back what was taken away (the Undo button). */
export const restoreAction = async (
  kind: Removable,
  id: string,
): Promise<Result<void, NookError>> =>
  removalSchema.safeParse([kind, id]).success
    ? withNook((app) => app.restore(kind, id))
    : { ok: false, error: 'invalid-input' }

/** The real catalogue: Open Library and Google Books, with their subjects tidied to one genre. */
const catalogue: BookCatalogue = {
  search: async (words) => {
    const found = await searchCatalogues(words)
    if (!found.ok) return found
    return {
      ok: true,
      value: found.value.map(({ subjects, ...book }) => ({ ...book, genre: genreFrom(subjects) })),
    }
  },
  covers: findCatalogueCovers,
}

/** Only people signed in may use the lookups, so the app is no open door to other sites. */
const isSignedIn = async () => (await getViewer()).ok

export const searchBooksAction = async (words: string): Promise<Result<FoundBook[], NookError>> =>
  (await isSignedIn()) ? searchBooks(catalogue)(words) : { ok: false, error: 'signed-out' }

export const findCoversAction = async (
  book: CatalogueBook,
): Promise<Result<FoundCover[], NookError>> =>
  (await isSignedIn()) ? findCovers(catalogue)(book) : { ok: false, error: 'signed-out' }

/**
 * A catalogue's cover as a picture the phone can read colours from. Only Open Library's and
 * Google's own addresses are fetched.
 */
export const loadCoverAction = async (
  url: string,
): Promise<Result<{ mimeType: string; base64: string }, NookError>> => {
  if (typeof url !== 'string' || !isCoverAddress(url)) return { ok: false, error: 'invalid-input' }
  if (!(await isSignedIn())) return { ok: false, error: 'signed-out' }
  try {
    return { ok: true, value: await fetchCoverPicture(url) }
  } catch (error) {
    console.error('nook cover failed', error instanceof Error ? error.message : error)
    return { ok: false, error: 'lookup-failed' }
  }
}
