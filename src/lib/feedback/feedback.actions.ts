'use server'

import { z } from 'zod'
import type { Result } from '@/lib/result'
import {
  FEEDBACK_STATUSES,
  feedbackDraftSchema,
  feedbackNoteSchema,
  type FeedbackError,
} from './feedback-note.entity'
import type { FeedbackContainer } from './feedback.container'
import { getSignedInFeedback } from './feedback.queries'

// Each action is a door from the phone into the server. Anyone can knock on it directly, so
// every one checks who is signed in and checks its input with zod before a use case runs.

/** Most notes one browser can hand over at once when moving them to the database. */
const IMPORT_MAX = 500

const invalid = { ok: false, error: 'invalid-input' } as const

/** Checks the input, then runs one use case on it; bad input never reaches the database. */
const withInput = async <I, T>(
  schema: z.ZodType<I>,
  input: unknown,
  run: (app: FeedbackContainer, value: I) => Promise<Result<T, FeedbackError>>,
): Promise<Result<T, FeedbackError>> => {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return invalid
  return run(await getSignedInFeedback(), parsed.data)
}

const id = z.uuid()

/** Every live note of the household, both of yours. */
export const listNotes = async () => (await getSignedInFeedback()).list()

export const addNote = async (draft: unknown) =>
  withInput(feedbackDraftSchema, draft, (app, value) => app.add(value))

export const setStatus = async (noteId: unknown, status: unknown) =>
  withInput(
    z.object({ noteId: id, status: z.enum(FEEDBACK_STATUSES) }),
    { noteId, status },
    (app, value) => app.setStatus(value.noteId, value.status),
  )

export const remove = async (noteId: unknown) =>
  withInput(id, noteId, (app, value) => app.remove(value))

export const restore = async (noteId: unknown) =>
  withInput(id, noteId, (app, value) => app.restore(value))

/** Notes written in a browser before #24, moved once into the database. */
export const importNotes = async (notes: unknown) =>
  withInput(z.array(feedbackNoteSchema.extend({ id })).max(IMPORT_MAX), notes, (app, value) =>
    app.importNotes(value),
  )
