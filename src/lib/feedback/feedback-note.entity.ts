import { z } from 'zod'

export const FEEDBACK_KINDS = ['idea', 'bug'] as const
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]

export const FEEDBACK_STATUSES = ['open', 'done'] as const
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number]

/** Matches the check on `core.feedback.body`. */
export const FEEDBACK_BODY_MAX = 2000

/** The slug notes about Our Hub itself are filed under. */
export const HUB_SLUG = 'shell'

/** Expected failures of the feedback use cases. */
export type FeedbackError = 'invalid-input' | 'not-found'

const slugSchema = z.string().regex(/^[a-z][a-z0-9]*$/)
// A path inside the app, kept short like the database check; null means the whole app.
const screenSchema = z.string().regex(/^\//).max(200).nullable()

/** What a person writes: the rest of a note is filled in when it is saved. */
export const feedbackDraftSchema = z.object({
  appSlug: slugSchema,
  screen: screenSchema,
  kind: z.enum(FEEDBACK_KINDS),
  body: z.string().trim().min(1).max(FEEDBACK_BODY_MAX),
})

export type FeedbackDraft = z.input<typeof feedbackDraftSchema>

export const feedbackNoteSchema = feedbackDraftSchema.extend({
  id: z.string().min(1),
  status: z.enum(FEEDBACK_STATUSES),
  createdAt: z.coerce.date<Date | string>(),
  doneAt: z.coerce.date<Date | string>().nullable(),
  // Who wrote it, by display name, so each of you can tell your notes apart. Filled in when the
  // notes are read; a note just written, or one from before names were kept, has none.
  authorName: z.string().nullable().default(null),
})

/** One idea or bug report about an app, or one screen of it. */
export type FeedbackNote = z.output<typeof feedbackNoteSchema>

export const markDone = (note: FeedbackNote, at: Date): FeedbackNote => ({
  ...note,
  status: 'done',
  doneAt: at,
})

export const reopen = (note: FeedbackNote): FeedbackNote => ({
  ...note,
  status: 'open',
  doneAt: null,
})

/** What the hub list shows; an empty field means "all". */
export type FeedbackFilter = {
  status: FeedbackStatus
  appSlug?: string
  kind?: FeedbackKind
}

/** Notes that match, newest first, so the latest thought is on top. */
export const filterNotes = (notes: readonly FeedbackNote[], filter: FeedbackFilter) =>
  [...notes]
    .filter((note) => note.status === filter.status)
    .filter((note) => !filter.appSlug || note.appSlug === filter.appSlug)
    .filter((note) => !filter.kind || note.kind === filter.kind)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

export const countOpen = (notes: readonly FeedbackNote[]) =>
  notes.filter((note) => note.status === 'open').length

/** Apps that have notes, so the hub's app filter only offers useful choices. */
export const appsWithNotes = (notes: readonly FeedbackNote[]) => [
  ...new Set(notes.map((note) => note.appSlug)),
]

const toWords = (segment: string) => segment.replaceAll('-', ' ')

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * A readable name for the screen a note is about, from its path.
 * @example screenLabel('aligner', '/aligner/photos/compare') // 'Photos › compare'
 */
export const screenLabel = (appSlug: string, screen: string | null) => {
  if (screen === null) return 'Whole app'
  const prefix = appSlug === HUB_SLUG ? '' : `/${appSlug}`
  const rest = screen.startsWith(prefix) ? screen.slice(prefix.length) : screen
  const segments = rest.split('/').filter(Boolean).map(toWords)
  if (segments.length === 0) return 'Main screen'
  return capitalise(segments.join(' › '))
}
