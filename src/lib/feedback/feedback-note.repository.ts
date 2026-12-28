import type { FeedbackNote } from './feedback-note.entity'

/** Which notes a list reads: one app's, or every app's when no app is given. */
export type FeedbackScope = { appSlug?: string }

/** Where feedback notes are kept. Reads skip deleted notes. */
export type FeedbackNoteRepository = {
  list: (scope?: FeedbackScope) => Promise<FeedbackNote[]>
  findById: (id: string) => Promise<FeedbackNote | null>
  /** Adds the note, or replaces the one with the same id. */
  save: (note: FeedbackNote) => Promise<void>
  /** Marks the note deleted (ADR-0003); it is never removed. */
  softDelete: (id: string) => Promise<void>
  /**
   * Adds the note only if no note, live or deleted, has its id; true when it was added.
   * Moving notes from the browser uses it, so running it twice never doubles or revives one.
   */
  saveIfNew: (note: FeedbackNote) => Promise<boolean>
  /** Brings back a note deleted by mistake, for Undo. */
  restore: (id: string) => Promise<void>
}
