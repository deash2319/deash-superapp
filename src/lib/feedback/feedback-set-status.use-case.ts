import type { Result } from '@/lib/result'
import {
  markDone,
  reopen,
  type FeedbackError,
  type FeedbackNote,
  type FeedbackStatus,
} from './feedback-note.entity'
import type { FeedbackNoteRepository } from './feedback-note.repository'

type SetStatusDeps = { notes: FeedbackNoteRepository; now: () => Date }

/** Ticks a note off once it has been worked on, or opens it again. */
export const setStatus =
  ({ notes, now }: SetStatusDeps) =>
  async (id: string, status: FeedbackStatus): Promise<Result<FeedbackNote, FeedbackError>> => {
    const note = await notes.findById(id)
    if (!note) return { ok: false, error: 'not-found' }
    const next = status === 'done' ? markDone(note, now()) : reopen(note)
    await notes.save(next)
    return { ok: true, value: next }
  }
