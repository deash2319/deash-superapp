import type { Result } from '@/lib/result'
import type { FeedbackError } from './feedback-note.entity'
import type { FeedbackNoteRepository } from './feedback-note.repository'

type DeleteNoteDeps = { notes: FeedbackNoteRepository }

/** Removes a note from the list; the row is only marked deleted (ADR-0003). */
export const deleteNote =
  ({ notes }: DeleteNoteDeps) =>
  async (id: string): Promise<Result<void, FeedbackError>> => {
    if (!(await notes.findById(id))) return { ok: false, error: 'not-found' }
    await notes.softDelete(id)
    return { ok: true, value: undefined }
  }
