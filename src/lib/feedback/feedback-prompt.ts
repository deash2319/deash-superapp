import { formatShortDate } from './feedback-copy'
import { screenLabel, type FeedbackKind, type FeedbackNote } from './feedback-note.entity'

/** How long a note's ref is: the start of its id, enough to tell notes apart and find one. */
export const REF_LENGTH = 8

/** A short handle for a note, so the IDE can say which notes it finished. */
export const noteRef = (note: Pick<FeedbackNote, 'id'>) => note.id.slice(0, REF_LENGTH)

const SECTIONS: readonly { kind: FeedbackKind; heading: string; prefix: string; ask: string }[] = [
  {
    kind: 'bug',
    heading: '## Bugs (fix these first)',
    prefix: 'B',
    ask: '→ Reproduce it, find the cause, write a failing test, then fix.',
  },
  {
    kind: 'idea',
    heading: '## Ideas',
    prefix: 'I',
    ask: '→ Suggest the smallest design. Ask me if anything is unclear.',
  },
]

const HEADER = [
  '# Feedback to work on: deash-superapp',
  'Repo: deash2319/deash-superapp (Next.js 16, Supabase). Read CLAUDE.md first.',
]

const HOUSE_RULES = [
  '## House rules',
  'Soft deletes only (is_deleted), no `function` keyword, unit tests for',
  'every function, an ADR for any new dependency, one branch per app,',
  'PRs for my review.',
]

const HOW_TO_WORK = [
  '## How to work',
  '1. Start with a short plan: each item, your approach, any questions.',
  '2. Wait for my go-ahead, then build.',
  '3. End by listing the refs you finished, so I can close them.',
]

export type FeedbackPromptInput = {
  notes: readonly FeedbackNote[]
  /** The app's display name for a slug, such as "Aligner" for "aligner". */
  appName: (appSlug: string) => string
}

const byAppThenAge =
  (appName: FeedbackPromptInput['appName']) => (a: FeedbackNote, b: FeedbackNote) =>
    appName(a.appSlug).localeCompare(appName(b.appSlug)) ||
    a.createdAt.getTime() - b.createdAt.getTime()

const describeNote = (
  note: FeedbackNote,
  label: string,
  appName: FeedbackPromptInput['appName'],
  ask: string,
) => {
  const meta = [
    label,
    `${appName(note.appSlug)} › ${screenLabel(note.appSlug, note.screen)}`,
    note.authorName,
    formatShortDate(note.createdAt),
    `ref ${noteRef(note)}`,
    // The IDE cannot open the picture, so say where to find it.
    note.photoPath ? 'screenshot on Our Hub' : null,
  ].filter(Boolean)
  // A second round: say what was tried and what is still wrong, so the fix isn't repeated.
  const followUp =
    note.status === 'follow_up'
      ? [
          `Follow-up: the last fix didn't work.`,
          note.closeRemark ? `Tried before: ${note.closeRemark.trim()}` : null,
          note.followUpNote ? `Still wrong: ${note.followUpNote.trim()}` : null,
        ].filter(Boolean)
      : []
  return [meta.join(' · '), note.body.trim(), ...followUp, ask].join('\n')
}

/**
 * Turns chosen feedback notes into a prompt to paste into an IDE agent: bugs first, then ideas,
 * each grouped by app and oldest first, then the house rules and how to work.
 * Pure: it changes no note.
 */
export const buildFeedbackPrompt = ({ notes, appName }: FeedbackPromptInput) => {
  const sections = SECTIONS.flatMap(({ kind, heading, prefix, ask }) => {
    const ofKind = notes.filter((note) => note.kind === kind).sort(byAppThenAge(appName))
    if (ofKind.length === 0) return []
    const items = ofKind.map((note, index) =>
      describeNote(note, `${prefix}${index + 1}`, appName, ask),
    )
    return [[heading, ...items].join('\n\n')]
  })
  return [HEADER.join('\n'), ...sections, HOUSE_RULES.join('\n'), HOW_TO_WORK.join('\n')].join(
    '\n\n',
  )
}
