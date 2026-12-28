import { addNote } from './feedback-add-note.use-case'
import { deleteNote } from './feedback-delete-note.use-case'
import { editNote } from './feedback-edit-note.use-case'
import { importNotes } from './feedback-import-notes.use-case'
import { listNotes } from './feedback-list-notes.use-case'
import { createMemoryFeedbackNoteRepository } from './feedback-note.memory-repository'
import type { FeedbackNoteRepository, FeedbackScope } from './feedback-note.repository'
import {
  createSupabaseFeedbackNoteRepository,
  type FeedbackDb,
} from './feedback-note.supabase-repository'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import type { FeedbackPhotoRepository } from './feedback-photo.repository'
import { createSupabaseFeedbackPhotoRepository } from './feedback-photo.supabase-repository'
import { restoreNote } from './feedback-restore-note.use-case'
import { setStatus } from './feedback-set-status.use-case'
import { createFeedbackMocks } from './feedback.mocks'

type FeedbackContainerOptions = { newId?: () => string; now?: () => Date }

/** Composition root: gives every feedback use case the same notes and photo repositories. */
export const createFeedbackContainer = (
  notes: FeedbackNoteRepository,
  photos: FeedbackPhotoRepository,
  { newId = () => crypto.randomUUID(), now = () => new Date() }: FeedbackContainerOptions = {},
) => ({
  /** The household's live notes: one app's, or every app's when no app is given. */
  list: (scope?: FeedbackScope) => listNotes({ notes, photos })(scope),
  add: addNote({ notes, photos, newId, now }),
  setStatus: setStatus({ notes, now }),
  edit: editNote({ notes }),
  remove: deleteNote({ notes }),
  restore: restoreNote({ notes }),
  importNotes: importNotes({ notes }),
})

export type FeedbackContainer = ReturnType<typeof createFeedbackContainer>

/**
 * The real thing: the use cases on `core.feedback`, built on the server for one request and
 * acting as the signed-in person, so row-level security decides what they can touch.
 */
export const createSupabaseFeedbackContainer = (db: FeedbackDb) =>
  createFeedbackContainer(
    createSupabaseFeedbackNoteRepository(db),
    createSupabaseFeedbackPhotoRepository(db),
  )

/** What sample feedback starts from: the sample notes, or nothing. */
export type FeedbackMockStart = 'sample' | 'empty'

/**
 * The same use cases on notes held in memory, built in the browser. Tests use it, and so does
 * local work without Supabase settings (ADR-0007).
 */
export const createMockFeedbackContainer = (
  start: FeedbackMockStart,
  now: Date,
  options?: FeedbackContainerOptions,
) =>
  createFeedbackContainer(
    createMemoryFeedbackNoteRepository({
      seed: start === 'sample' ? createFeedbackMocks(now) : [],
    }),
    createMemoryPhotoBucket(),
    options,
  )
