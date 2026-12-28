import type { Result } from '@/lib/result'
import type { FeedbackError } from './feedback-note.entity'
import type { FeedbackNoteRepository } from './feedback-note.repository'

type RestoreNoteDeps = { notes: FeedbackNoteRepository }

/** Undo for a delete: the note comes back as it was. */
export const restoreNote =
  ({ notes }: RestoreNoteDeps) =>
  async (id: string): Promise<Result<void, FeedbackError>> => {
    await notes.restore(id)
    return (await notes.findById(id))
      ? { ok: true, value: undefined }
      : { ok: false, error: 'not-found' }
  }
