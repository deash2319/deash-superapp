import type { Result } from '@/lib/result'
import type { FeedbackError, FeedbackNote } from './feedback-note.entity'
import type { FeedbackNoteRepository } from './feedback-note.repository'

type ImportNotesDeps = { notes: FeedbackNoteRepository }

/**
 * Moves notes written before they were kept in the database (#24). A note that is already
 * there, even one deleted since, is skipped, so running it again changes nothing.
 * @returns how many notes were added
 */
export const importNotes =
  ({ notes }: ImportNotesDeps) =>
  async (incoming: readonly FeedbackNote[]): Promise<Result<number, FeedbackError>> => {
    let added = 0
    for (const note of incoming) {
      if (await notes.saveIfNew(note)) added += 1
    }
    return { ok: true, value: added }
  }
