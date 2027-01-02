import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import { createSupabasePhotoBucket } from '@/lib/photo/photo-bucket.supabase-repository'
import { copyBook } from '../application/nook-copy-book.use-case'
import { finishBook } from '../application/nook-finish-book.use-case'
import { getOverview } from '../application/nook-get-overview.use-case'
import { createMemoryReadingDayRepository } from '../application/nook-reading-day.memory-repository'
import { moveBook, setProgress } from '../application/nook-read-on.use-case'
import { remove, restore } from '../application/nook-remove.use-case'
import type { NookRepositories } from '../application/nook-repositories.repository'
import { createMemoryRowRepository } from '../application/nook-row.memory-repository'
import { saveBook } from '../application/nook-save-book.use-case'
import { saveGoal } from '../application/nook-save-goal.use-case'
import { saveList, setBookLists } from '../application/nook-save-list.use-case'
import { saveNote } from '../application/nook-save-note.use-case'
import type { Clock, NewId } from '../application/nook.ports'
import {
  BOOK_ROWS,
  GOAL_ROWS,
  LIST_BOOK_ROWS,
  LIST_ROWS,
  NOTE_ROWS,
  REVIEW_ROWS,
} from '../infrastructure/nook.mappers'
import { createNookMocks, MOCK_PERSON_ID } from '../infrastructure/nook.mocks'
import { createSupabaseReadingDayRepository } from '../infrastructure/nook-reading-day.supabase-repository'
import {
  createSupabaseRowRepository,
  type NookSupabaseContext,
} from '../infrastructure/nook-row.supabase-repository'

export type { NookOverview } from '../application/nook-get-overview.use-case'
export type { Removable } from '../application/nook-remove.use-case'
export type { CoverInput, SaveBookInput } from '../application/nook-save-book.use-case'
export type { SaveListInput } from '../application/nook-save-list.use-case'
export type { SaveNoteInput } from '../application/nook-save-note.use-case'
export { createMockLookup } from '../infrastructure/nook-cover.mocks'
export { MOCK_OTHER_ID, MOCK_OTHER_NAME, MOCK_PERSON_ID } from '../infrastructure/nook.mocks'

/** The private bucket covers are kept in (01-architecture, Storage). */
export const NOOK_COVER_BUCKET = 'nook-covers'

type NookContainerOptions = { personId: string; newId?: NewId; now?: Clock }

/**
 * Composition root for the use cases that read and change the library. Looking books up is not
 * here: it asks other websites, so it runs on the server only, in `nook.actions.ts`.
 */
export const createNookContainer = (
  repositories: NookRepositories,
  { personId, newId = () => crypto.randomUUID(), now = () => new Date() }: NookContainerOptions,
) => {
  const all = { ...repositories, personId, newId, now }
  return {
    getOverview: getOverview(repositories, personId),
    saveBook: saveBook(all),
    copyBook: copyBook(all),
    setProgress: setProgress(all),
    moveBook: moveBook(all),
    finishBook: finishBook(all),
    saveNote: saveNote(all),
    saveList: saveList(all),
    setBookLists: setBookLists(all),
    saveGoal: saveGoal(all),
    remove: remove(all),
    restore: restore(repositories),
  }
}

export type NookContainer = ReturnType<typeof createNookContainer>

/** What the sample starts from: the made-up library, or nothing. */
export type NookMockStart = 'sample' | 'empty'

/** Memory repositories holding the sample library, or empty ones. */
export const createMemoryNookRepositories = (start: NookMockStart, now: Date): NookRepositories => {
  const mocks = start === 'sample' ? createNookMocks(now) : null
  return {
    books: createMemoryRowRepository(mocks?.books),
    reviews: createMemoryRowRepository(mocks?.reviews),
    notes: createMemoryRowRepository(mocks?.notes),
    lists: createMemoryRowRepository(mocks?.lists),
    listBooks: createMemoryRowRepository(mocks?.listBooks),
    goals: createMemoryRowRepository(mocks?.goals),
    readingDays: createMemoryReadingDayRepository(MOCK_PERSON_ID, mocks?.readingDays),
    covers: createMemoryPhotoBucket(),
  }
}

/**
 * The same use cases on memory repositories, built in the browser. Used by the tests, and by the
 * screens when the app has no database set up (local work without Supabase settings).
 */
export const createMockNookContainer = (start: NookMockStart, now: Date) =>
  createNookContainer(createMemoryNookRepositories(start, now), { personId: MOCK_PERSON_ID })

/** The use cases on Supabase, for the signed-in person. Built per request, on the server. */
export const createSupabaseNookContainer = (context: NookSupabaseContext) =>
  createNookContainer(
    {
      books: createSupabaseRowRepository(context, BOOK_ROWS),
      reviews: createSupabaseRowRepository(context, REVIEW_ROWS),
      notes: createSupabaseRowRepository(context, NOTE_ROWS),
      lists: createSupabaseRowRepository(context, LIST_ROWS),
      listBooks: createSupabaseRowRepository(context, LIST_BOOK_ROWS),
      goals: createSupabaseRowRepository(context, GOAL_ROWS),
      readingDays: createSupabaseReadingDayRepository(context),
      covers: createSupabasePhotoBucket({
        client: context.client,
        bucket: NOOK_COVER_BUCKET,
        householdId: context.householdId,
        owner: 'nook',
      }),
    },
    { personId: context.userId },
  )
