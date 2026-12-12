import type { FeedbackNote } from './feedback-note.entity'

/** Where feedback notes are kept. Reads skip deleted notes. */
export type FeedbackNoteRepository = {
  list: () => Promise<FeedbackNote[]>
  findById: (id: string) => Promise<FeedbackNote | null>
  /** Adds the note, or replaces the one with the same id. */
  save: (note: FeedbackNote) => Promise<void>
  /** Marks the note deleted (ADR-0003); it is never removed. */
  softDelete: (id: string) => Promise<void>
  /** Brings back a note deleted by mistake, for Undo. */
  restore: (id: string) => Promise<void>
}
