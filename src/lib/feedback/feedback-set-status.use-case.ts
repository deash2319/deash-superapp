import type { Result } from '@/lib/result'
import {
  close,
  followUp,
  park,
  feedbackStatusChangeSchema,
  reopen,
  type FeedbackError,
  type FeedbackNote,
  type FeedbackStatusChange,
} from './feedback-note.entity'
import type { FeedbackNoteRepository } from './feedback-note.repository'

type SetStatusDeps = { notes: FeedbackNoteRepository; now: () => Date }

/**
 * Closes a note as done or won't do, with a remark on what was done or why not, parks it in the
 * backlog, opens it again, or sends a done note back as not fixed yet with what is still wrong.
 * Won't do without a remark, or a follow-up without a note, is refused as invalid input.
 */
export const setStatus =
  ({ notes, now }: SetStatusDeps) =>
  async (
    id: string,
    change: FeedbackStatusChange,
  ): Promise<Result<FeedbackNote, FeedbackError>> => {
    const parsed = feedbackStatusChangeSchema.safeParse(change)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const note = await notes.findById(id)
    if (!note) return { ok: false, error: 'not-found' }
    const wanted = parsed.data
    const next =
      wanted.status === 'open'
        ? reopen(note)
        : wanted.status === 'backlog'
          ? park(note)
          : wanted.status === 'follow_up'
            ? followUp(note, wanted.note)
            : close(note, wanted.status, wanted.remark, now())
    await notes.save(next)
    return { ok: true, value: next }
  }
