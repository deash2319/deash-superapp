/**
 * Mappers turn a `core.feedback` row (snake_case, dates as text) into a FeedbackNote and back.
 * Rows are checked with zod on the way in, so a changed column shows up as a clear error.
 */
import { z } from 'zod'
import {
  FEEDBACK_KINDS,
  FEEDBACK_STATUSES,
  isClosed,
  type FeedbackNote,
} from './feedback-note.entity'

export const FEEDBACK_COLUMNS =
  'id, app_slug, screen, kind, body, status, created_at, done_at, done_by, close_remark, follow_up_note, created_by, photo_path'

export const feedbackRowSchema = z.object({
  id: z.string(),
  app_slug: z.string(),
  screen: z.string().nullable(),
  kind: z.enum(FEEDBACK_KINDS),
  body: z.string(),
  status: z.enum(FEEDBACK_STATUSES),
  created_at: z.string(),
  done_at: z.string().nullable(),
  // Optional so a row read before the close columns existed still parses.
  done_by: z.string().nullable().default(null),
  close_remark: z.string().nullable().default(null),
  // Optional so a row read before follow-ups existed still parses.
  follow_up_note: z.string().nullable().default(null),
  created_by: z.string().nullable(),
  // Optional so a row read before notes had photos still parses.
  photo_path: z.string().nullable().default(null),
})

/** Who wrote what: user id → display name, from `core.profiles`. */
export type AuthorNames = ReadonlyMap<string, string>

const nameOf = (names: AuthorNames, userId: string | null) =>
  userId ? (names.get(userId) ?? null) : null

/** A `core.feedback` row as a FeedbackNote, with the names of who wrote and closed it. */
export const toFeedbackNote = (row: unknown, names: AuthorNames = new Map()): FeedbackNote => {
  const parsed = feedbackRowSchema.parse(row)
  return {
    id: parsed.id,
    appSlug: parsed.app_slug,
    screen: parsed.screen,
    kind: parsed.kind,
    body: parsed.body,
    status: parsed.status,
    createdAt: new Date(parsed.created_at),
    doneAt: parsed.done_at ? new Date(parsed.done_at) : null,
    closeRemark: parsed.close_remark,
    followUpNote: parsed.follow_up_note,
    closedByName: nameOf(names, parsed.done_by),
    authorName: nameOf(names, parsed.created_by),
    photoPath: parsed.photo_path,
    photoUrl: null,
  }
}

/**
 * A note as the columns to write. `created_by` is left out: the database fills it in with the
 * signed-in person on insert and keeps it on update, so marking the other person's note done
 * never changes who wrote it. `done_by` records who closed it.
 */
export const fromFeedbackNote = (note: FeedbackNote, householdId: string, userId: string) => ({
  id: note.id,
  household_id: householdId,
  app_slug: note.appSlug,
  screen: note.screen,
  kind: note.kind,
  body: note.body,
  status: note.status,
  created_at: note.createdAt.toISOString(),
  done_at: note.doneAt ? note.doneAt.toISOString() : null,
  done_by: isClosed(note) ? userId : null,
  close_remark: note.closeRemark,
  follow_up_note: note.followUpNote,
  photo_path: note.photoPath,
})

/** The columns a soft delete sets (ADR-0003). */
export const softDeleteColumns = (userId: string, now: Date) => ({
  is_deleted: true,
  deleted_at: now.toISOString(),
  deleted_by: userId,
})

/** The columns that bring a soft-deleted note back, for Undo. */
export const restoreColumns = () => ({ is_deleted: false, deleted_at: null, deleted_by: null })

const profilesSchema = z.array(z.object({ id: z.string(), display_name: z.string() }))

/** `core.profiles` rows as a lookup from user id to display name. */
export const toAuthorNames = (rows: unknown): AuthorNames =>
  new Map(profilesSchema.parse(rows).map((profile) => [profile.id, profile.display_name]))
