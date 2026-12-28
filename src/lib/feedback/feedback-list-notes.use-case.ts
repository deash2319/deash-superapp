import type { FeedbackNote } from './feedback-note.entity'
import type { FeedbackNoteRepository, FeedbackScope } from './feedback-note.repository'
import type { FeedbackPhotoRepository } from './feedback-photo.repository'

type ListNotesDeps = { notes: FeedbackNoteRepository; photos: FeedbackPhotoRepository }

/**
 * The household's live notes (one app's, or every app's), each with an address to show its
 * screenshot. All the photos are signed in one call, however many notes there are.
 */
export const listNotes =
  ({ notes, photos }: ListNotesDeps) =>
  async (scope?: FeedbackScope): Promise<FeedbackNote[]> => {
    const found = await notes.list(scope)
    const paths = found.flatMap((note) => (note.photoPath ? [note.photoPath] : []))
    if (paths.length === 0) return found
    const urls = await photos.urlsFor(paths)
    return found.map((note) =>
      note.photoPath ? { ...note, photoUrl: urls[note.photoPath] ?? null } : note,
    )
  }
