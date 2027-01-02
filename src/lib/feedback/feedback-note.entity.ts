import { z } from 'zod'

export const FEEDBACK_KINDS = ['idea', 'bug'] as const
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]

export const FEEDBACK_STATUSES = ['open', 'follow_up', 'backlog', 'done', 'wont_do'] as const
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number]

/** How a note can be closed: worked on, or decided against. */
export const CLOSED_STATUSES = ['done', 'wont_do'] as const
export type ClosedStatus = (typeof CLOSED_STATUSES)[number]

/**
 * The three lists a note can be in: open (to work on now), backlog (parked for later) and
 * closed (done or won't do).
 */
export const FEEDBACK_VIEWS = ['open', 'backlog', 'closed'] as const
export type FeedbackView = (typeof FEEDBACK_VIEWS)[number]

/** Matches the check on `core.feedback.body`. */
export const FEEDBACK_BODY_MAX = 2000

/** Matches the check on `core.feedback.close_remark`. */
export const FEEDBACK_REMARK_MAX = 1000

/** Matches the check on `core.feedback.follow_up_note`. */
export const FEEDBACK_FOLLOW_UP_MAX = 1000

/**
 * Longest a note's photo may be as base64: the phone shrinks a screenshot well below this, and
 * server actions take 4 MB (next.config.ts).
 */
export const FEEDBACK_PHOTO_BASE64_MAX = 1_500_000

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

/** A screenshot sent with a new note, shrunk to a JPEG on the phone. */
export const feedbackPhotoSchema = z.object({
  mimeType: z.literal('image/jpeg'),
  base64: z.string().min(1).max(FEEDBACK_PHOTO_BASE64_MAX),
})

export type FeedbackPhoto = z.output<typeof feedbackPhotoSchema>

/** What the note form sends: the note, and a screenshot when one was attached. */
export const feedbackNewNoteSchema = feedbackDraftSchema.extend({
  photo: feedbackPhotoSchema.nullish().transform((photo) => photo ?? null),
})

export type FeedbackNewNote = z.input<typeof feedbackNewNoteSchema>

/** Where a note's photo is kept, inside the household's folder: one file per note. */
export const photoPathFor = (noteId: string) => `${noteId}.jpg`

export const feedbackNoteSchema = feedbackDraftSchema.extend({
  id: z.string().min(1),
  status: z.enum(FEEDBACK_STATUSES),
  createdAt: z.coerce.date<Date | string>(),
  // When it was closed, as done or won't do; null while it is open.
  doneAt: z.coerce.date<Date | string>().nullable(),
  // What was done, or why not. Kept when the note is opened again, so the next close starts
  // from it.
  closeRemark: z.string().nullable().default(null),
  // What was still wrong when a done note came back as not fixed yet. Kept after it is closed
  // again, so a later look shows why it took a second round.
  followUpNote: z.string().nullable().default(null),
  // Who closed it, by display name; filled in when the notes are read, like authorName.
  closedByName: z.string().nullable().default(null),
  // Who wrote it, by display name, so each of you can tell your notes apart. Filled in when the
  // notes are read; a note just written, or one from before names were kept, has none.
  authorName: z.string().nullable().default(null),
  // The screenshot's file, inside the household's folder; null when the note has none.
  photoPath: z.string().nullable().default(null),
  // A short-lived address to show the screenshot, filled in when the notes are read.
  photoUrl: z.string().nullable().default(null),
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

/** How a note's status changes: opened again, parked, sent back as not fixed, or closed. */
export const feedbackStatusChangeSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('open') }),
  // Not fixed yet: says what is still wrong, as the database's check does.
  z.object({
    status: z.literal('follow_up'),
    note: z.string().trim().min(1).max(FEEDBACK_FOLLOW_UP_MAX),
  }),
  z.object({ status: z.literal('backlog') }),
  z
    .object({ status: z.enum(CLOSED_STATUSES), remark: remarkSchema })
    // Saying no to an idea needs a reason, as the database's check does.
    .refine((change) => change.status === 'done' || change.remark !== null, {
      message: "Won't do needs a remark",
      path: ['remark'],
    }),
])

export type FeedbackStatusChange = z.input<typeof feedbackStatusChangeSchema>

/**
 * A note changed after it was sent (feedback of 22 Dec): its words, whether it is an idea or a
 * bug, and its remark, which can be kept on an open note too.
 */
export const feedbackEditSchema = z.object({
  kind: z.enum(FEEDBACK_KINDS),
  body: z.string().trim().min(1).max(FEEDBACK_BODY_MAX),
  remark: remarkSchema,
})

export type FeedbackEdit = z.input<typeof feedbackEditSchema>

/** The note with its new words, kind and remark; where it stands and who closed it stay. */
export const editNote = (
  note: FeedbackNote,
  { kind, body, remark }: z.output<typeof feedbackEditSchema>,
): FeedbackNote => ({ ...note, kind, body, closeRemark: remark })

export const isClosed = (note: FeedbackNote) =>
  (CLOSED_STATUSES as readonly FeedbackStatus[]).includes(note.status)

/** Parked for later: still to do, but not in this round of work. */
export const isBacklog = (note: FeedbackNote) => note.status === 'backlog'

/** Open now: neither parked nor closed, so Generate prompt picks it up. Follow-ups count. */
export const isOpen = (note: FeedbackNote) => note.status === 'open' || note.status === 'follow_up'

/** Back from done because the fix didn't work: open again, with what is still wrong. */
export const isFollowUp = (note: FeedbackNote) => note.status === 'follow_up'

/** Closes a note as done or won't do, with what was done or why not. */
export const close = (
  note: FeedbackNote,
  status: ClosedStatus,
  remark: string | null,
  at: Date,
): FeedbackNote => ({ ...note, status, doneAt: at, closeRemark: remark, closedByName: null })

/** Parks a note in the backlog. A closed note opens first, so it loses its close time. */
export const park = (note: FeedbackNote): FeedbackNote => ({
  ...note,
  status: 'backlog',
  doneAt: null,
  closedByName: null,
})

/**
 * Sends a done note back as not fixed yet, with what is still wrong. It is open work again, so it
 * loses its close time; its close remark stays, so the next attempt sees what was tried.
 */
export const followUp = (note: FeedbackNote, still: string): FeedbackNote => ({
  ...note,
  status: 'follow_up',
  doneAt: null,
  closedByName: null,
  followUpNote: still,
})

/** Opens a note again. Its remark stays, so closing it again starts from it. */
export const reopen = (note: FeedbackNote): FeedbackNote => ({
  ...note,
  status: 'open',
  doneAt: null,
  closedByName: null,
})

/**
 * The remark a list shows: on a follow-up what is still wrong, as it came after the remark the
 * note was closed with.
 */
export const latestRemark = (note: FeedbackNote) =>
  isFollowUp(note) ? note.followUpNote : note.closeRemark

/** What a list shows; without an app, every app's notes. */
export type FeedbackFilter = { view: FeedbackView; appSlug?: string }

const VIEW_OF: Record<FeedbackStatus, FeedbackView> = {
  open: 'open',
  follow_up: 'open',
  backlog: 'backlog',
  done: 'closed',
  wont_do: 'closed',
}

/** The list a note shows in. */
export const viewOf = (note: FeedbackNote): FeedbackView => VIEW_OF[note.status]

const inView = (note: FeedbackNote, view: FeedbackView) => viewOf(note) === view

/** Notes that match, newest first, so the latest thought is on top. */
export const filterNotes = (notes: readonly FeedbackNote[], filter: FeedbackFilter) =>
  [...notes]
    .filter((note) => inView(note, filter.view))
    .filter((note) => !filter.appSlug || note.appSlug === filter.appSlug)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

/** Notes to work on now; parked ones are left out, like closed ones. */
export const countOpen = (notes: readonly FeedbackNote[]) => notes.filter(isOpen).length

/** How many notes are in each list, for the Open, Backlog and Closed tabs. */
export const countByView = (notes: readonly FeedbackNote[]): Record<FeedbackView, number> => {
  const counts: Record<FeedbackView, number> = { open: 0, backlog: 0, closed: 0 }
  for (const note of notes) counts[viewOf(note)] += 1
  return counts
}

/**
 * Notes under the app they are about, in the order given. From a newest-first list
 * (`filterNotes`), the app with the newest note comes first.
 */
export const groupNotesByApp = (notes: readonly FeedbackNote[]) => {
  const groups = new Map<string, FeedbackNote[]>()
  for (const note of notes) {
    const group = groups.get(note.appSlug)
    if (group) group.push(note)
    else groups.set(note.appSlug, [note])
  }
  return [...groups].map(([appSlug, grouped]) => ({ appSlug, notes: grouped }))
}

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
