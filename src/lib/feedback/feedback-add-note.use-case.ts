import type { Result } from '@/lib/result'
import {
  feedbackNewNoteSchema,
  photoPathFor,
  type FeedbackError,
  type FeedbackNewNote,
  type FeedbackNote,
} from './feedback-note.entity'
import type { FeedbackNoteRepository } from './feedback-note.repository'
import type { FeedbackPhotoRepository } from './feedback-photo.repository'

type AddNoteDeps = {
  notes: FeedbackNoteRepository
  photos: FeedbackPhotoRepository
  newId: () => string
  now: () => Date
}

/**
 * Saves a new idea or bug report as an open note, with its screenshot when one was attached.
 * The photo is written first, so a note never points at a file that is not there.
 */
export const addNote =
  ({ notes, photos, newId, now }: AddNoteDeps) =>
  async (input: FeedbackNewNote): Promise<Result<FeedbackNote, FeedbackError>> => {
    const parsed = feedbackNewNoteSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { photo, ...draft } = parsed.data
    const id = newId()
    const photoPath = photo ? photoPathFor(id) : null
    if (photo && photoPath) await photos.save(photoPath, photo)
    const note: FeedbackNote = {
      ...draft,
      id,
      status: 'open',
      createdAt: now(),
      doneAt: null,
      closeRemark: null,
      followUpNote: null,
      closedByName: null,
      authorName: null,
      photoPath,
      photoUrl: null,
    }
    await notes.save(note)
    return { ok: true, value: note }
  }
