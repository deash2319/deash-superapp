import type { Result } from '@/lib/result'
import {
  editNote as applyEdit,
  feedbackEditSchema,
  type FeedbackEdit,
  type FeedbackError,
  type FeedbackNote,
} from './feedback-note.entity'
import type { FeedbackNoteRepository } from './feedback-note.repository'

type EditNoteDeps = { notes: FeedbackNoteRepository }

/**
 * Changes a note after it was sent: its words, idea or bug, and its remark (feedback of 22 Dec,
 * a note sent by mistake could not be fixed). A won't-do note keeps needing a remark, as the
 * database's check does, so clearing it is refused as invalid input.
 */
export const editNote =
  ({ notes }: EditNoteDeps) =>
  async (id: string, edit: FeedbackEdit): Promise<Result<FeedbackNote, FeedbackError>> => {
    const parsed = feedbackEditSchema.safeParse(edit)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const note = await notes.findById(id)
    if (!note) return { ok: false, error: 'not-found' }
    if (note.status === 'wont_do' && parsed.data.remark === null) {
      return { ok: false, error: 'invalid-input' }
    }
    const next = applyEdit(note, parsed.data)
    await notes.save(next)
    return { ok: true, value: next }
  }
