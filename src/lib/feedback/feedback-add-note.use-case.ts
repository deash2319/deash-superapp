import type { Result } from '@/lib/result'
import {
  feedbackDraftSchema,
  type FeedbackDraft,
  type FeedbackError,
  type FeedbackNote,
} from './feedback-note.entity'
import type { FeedbackNoteRepository } from './feedback-note.repository'

type AddNoteDeps = { notes: FeedbackNoteRepository; newId: () => string; now: () => Date }

/** Saves a new idea or bug report as an open note. */
export const addNote =
  ({ notes, newId, now }: AddNoteDeps) =>
  async (draft: FeedbackDraft): Promise<Result<FeedbackNote, FeedbackError>> => {
    const parsed = feedbackDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const note: FeedbackNote = {
      ...parsed.data,
      id: newId(),
      status: 'open',
      createdAt: now(),
      doneAt: null,
      closeRemark: null,
      closedByName: null,
      authorName: null,
    }
    await notes.save(note)
    return { ok: true, value: note }
  }
