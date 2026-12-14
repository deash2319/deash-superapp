import type { FeedbackNote } from './feedback-note.entity'
import type { FeedbackRow } from './feedback-note.memory-repository'

const DAY_MS = 86_400_000

type SampleNote = Pick<FeedbackNote, 'id' | 'appSlug' | 'screen' | 'kind' | 'body'> & {
  age: number
  isDone?: boolean
}

const SAMPLES: readonly SampleNote[] = [
  {
    id: 'sample-1',
    appSlug: 'aligner',
    screen: '/aligner/photos',
    kind: 'bug',
    body: 'Sample: the compare view should remember the last tray I picked.',
    age: 0,
  },
  {
    id: 'sample-2',
    appSlug: 'calendar',
    screen: '/calendar/week',
    kind: 'idea',
    body: 'Sample: show whose event it is with a coloured dot in the week view.',
    age: 1,
  },
  {
    id: 'sample-3',
    appSlug: 'shell',
    screen: null,
    kind: 'idea',
    body: 'Sample: a count of open feedback on the home screen.',
    age: 3,
    isDone: true,
  },
]

/** Sample notes for tests and for local work without Supabase settings (ADR-0007). */
export const createFeedbackMocks = (now: Date): FeedbackRow[] =>
  SAMPLES.map(({ age, isDone = false, ...note }) => ({
    note: {
      ...note,
      status: isDone ? 'done' : 'open',
      createdAt: new Date(now.getTime() - age * DAY_MS),
      doneAt: isDone ? new Date(now.getTime() - (age - 1) * DAY_MS) : null,
      authorName: null,
    },
    isDeleted: false,
  }))
