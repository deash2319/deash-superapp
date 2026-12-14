import { z } from 'zod'

export const FEEDBACK_KINDS = ['idea', 'bug'] as const
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]

export const FEEDBACK_STATUSES = ['open', 'done', 'wont_do'] as const
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number]

/** How a note can be closed: worked on, or decided against. */
export const CLOSED_STATUSES = ['done', 'wont_do'] as const
export type ClosedStatus = (typeof CLOSED_STATUSES)[number]

/** The two lists a note can be in; done and won't do are both closed. */
export const FEEDBACK_VIEWS = ['open', 'closed'] as const
export type FeedbackView = (typeof FEEDBACK_VIEWS)[number]

/** Matches the check on `core.feedback.body`. */
export const FEEDBACK_BODY_MAX = 2000

/** Matches the check on `core.feedback.close_remark`. */
export const FEEDBACK_REMARK_MAX = 1000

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
  // When it was closed, as done or won't do; null while it is open.
  doneAt: z.coerce.date<Date | string>().nullable(),
  // What was done, or why not. Kept when the note is opened again, so the next close starts
  // from it.
  closeRemark: z.string().nullable().default(null),
  // Who closed it, by display name; filled in when the notes are read, like authorName.
  closedByName: z.string().nullable().default(null),
  // Who wrote it, by display name, so each of you can tell your notes apart. Filled in when the
  // notes are read; a note just written, or one from before names were kept, has none.
  authorName: z.string().nullable().default(null),
})

/** One idea or bug report about an app, or one screen of it. */
export type FeedbackNote = z.output<typeof feedbackNoteSchema>

// An empty remark is no remark, so a blank box never reaches the database's check.
const remarkSchema = z
  .string()
  .trim()
  .max(FEEDBACK_REMARK_MAX)
  .nullish()
  .transform((remark) => remark || null)

/** How a note's status changes: opened again, or closed with an optional remark. */
export const feedbackStatusChangeSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('open') }),
  z
    .object({ status: z.enum(CLOSED_STATUSES), remark: remarkSchema })
    // Saying no to an idea needs a reason, as the database's check does.
    .refine((change) => change.status === 'done' || change.remark !== null, {
      message: "Won't do needs a remark",
      path: ['remark'],
    }),
])

export type FeedbackStatusChange = z.input<typeof feedbackStatusChangeSchema>

export const isClosed = (note: FeedbackNote) => note.status !== 'open'

/** Closes a note as done or won't do, with what was done or why not. */
export const close = (
  note: FeedbackNote,
  status: ClosedStatus,
  remark: string | null,
  at: Date,
): FeedbackNote => ({ ...note, status, doneAt: at, closeRemark: remark, closedByName: null })

/** Opens a note again. Its remark stays, so closing it again starts from it. */
export const reopen = (note: FeedbackNote): FeedbackNote => ({
  ...note,
  status: 'open',
  doneAt: null,
  closedByName: null,
})

/** What a list shows; an empty field means "all". */
export type FeedbackFilter = {
  view: FeedbackView
  appSlug?: string
  kind?: FeedbackKind
}

const inView = (note: FeedbackNote, view: FeedbackView) => (view === 'closed') === isClosed(note)

/** Notes that match, newest first, so the latest thought is on top. */
export const filterNotes = (notes: readonly FeedbackNote[], filter: FeedbackFilter) =>
  [...notes]
    .filter((note) => inView(note, filter.view))
    .filter((note) => !filter.appSlug || note.appSlug === filter.appSlug)
    .filter((note) => !filter.kind || note.kind === filter.kind)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

export const countOpen = (notes: readonly FeedbackNote[]) =>
  notes.filter((note) => !isClosed(note)).length

/** How many notes are in each list, for the Open and Closed tabs. */
export const countByView = (notes: readonly FeedbackNote[]): Record<FeedbackView, number> => {
  const open = countOpen(notes)
  return { open, closed: notes.length - open }
}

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
