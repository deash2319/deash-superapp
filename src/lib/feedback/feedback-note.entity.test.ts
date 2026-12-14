import { describe, expect, it } from 'vitest'
import {
  appsWithNotes,
  countOpen,
  feedbackDraftSchema,
  feedbackNoteSchema,
  filterNotes,
  markDone,
  reopen,
  screenLabel,
  type FeedbackNote,
} from './feedback-note.entity'

const note = (overrides: Partial<FeedbackNote> = {}): FeedbackNote => ({
  id: 'n1',
  appSlug: 'aligner',
  screen: '/aligner/photos',
  kind: 'bug',
  body: 'Compare loses the second photo',
  status: 'open',
  createdAt: new Date('2026-12-10T10:00:00Z'),
  doneAt: null,
  authorName: null,
  ...overrides,
})

describe('feedbackDraftSchema', () => {
  const draft = { appSlug: 'aligner', screen: '/aligner', kind: 'idea', body: '  Bigger ring  ' }

  it('trims the note', () => {
    expect(feedbackDraftSchema.parse(draft).body).toBe('Bigger ring')
  })

  it('refuses a blank note', () => {
    expect(feedbackDraftSchema.safeParse({ ...draft, body: '   ' }).success).toBe(false)
  })

  it('refuses a note longer than the database allows', () => {
    expect(feedbackDraftSchema.safeParse({ ...draft, body: 'x'.repeat(2001) }).success).toBe(false)
  })

  it('takes a screen as a path, or none for the whole app', () => {
    expect(feedbackDraftSchema.safeParse({ ...draft, screen: 'photos' }).success).toBe(false)
    expect(feedbackDraftSchema.safeParse({ ...draft, screen: null }).success).toBe(true)
  })

  it('only knows ideas and bugs', () => {
    expect(feedbackDraftSchema.safeParse({ ...draft, kind: 'question' }).success).toBe(false)
  })

  it('takes app slugs as the registry writes them', () => {
    expect(feedbackDraftSchema.safeParse({ ...draft, appSlug: 'Aligner' }).success).toBe(false)
  })
})

describe('feedbackNoteSchema', () => {
  it('reads dates back from saved text', () => {
    const saved = JSON.parse(JSON.stringify(note()))
    expect(feedbackNoteSchema.parse(saved).createdAt).toEqual(note().createdAt)
  })
})

describe('markDone and reopen', () => {
  it('records when a note was done, and clears it again', () => {
    const at = new Date('2026-12-12T09:00:00Z')
    const done = markDone(note(), at)
    expect(done).toMatchObject({ status: 'done', doneAt: at })
    expect(reopen(done)).toMatchObject({ status: 'open', doneAt: null })
  })
})

describe('filterNotes', () => {
  const notes = [
    note({ id: 'old', createdAt: new Date('2026-12-01T00:00:00Z') }),
    note({ id: 'new', createdAt: new Date('2026-12-11T00:00:00Z') }),
    note({ id: 'idea', kind: 'idea', appSlug: 'calendar', screen: '/calendar' }),
    note({ id: 'done', status: 'done', doneAt: new Date() }),
  ]

  it('shows open notes newest first', () => {
    expect(filterNotes(notes, { status: 'open' }).map((n) => n.id)).toEqual(['new', 'idea', 'old'])
  })

  it('narrows to one app and one kind', () => {
    expect(filterNotes(notes, { status: 'open', appSlug: 'calendar' }).map((n) => n.id)).toEqual([
      'idea',
    ])
    expect(filterNotes(notes, { status: 'open', kind: 'bug' })).toHaveLength(2)
  })

  it('shows done notes on their own', () => {
    expect(filterNotes(notes, { status: 'done' }).map((n) => n.id)).toEqual(['done'])
  })
})

describe('counts and apps', () => {
  it('counts open notes and lists each app once', () => {
    const notes = [
      note(),
      note({ id: 'b', appSlug: 'calendar' }),
      note({ id: 'c', status: 'done' }),
    ]
    expect(countOpen(notes)).toBe(2)
    expect(appsWithNotes(notes)).toEqual(['aligner', 'calendar'])
  })
})

describe('screenLabel', () => {
  it('names screens from their path', () => {
    expect(screenLabel('aligner', '/aligner/photos')).toBe('Photos')
    expect(screenLabel('aligner', '/aligner/photos/compare')).toBe('Photos › compare')
    expect(screenLabel('aligner', '/aligner')).toBe('Main screen')
    expect(screenLabel('shell', '/')).toBe('Main screen')
    expect(screenLabel('shell', '/feedback')).toBe('Feedback')
    expect(screenLabel('money', '/money/split-bill')).toBe('Split bill')
  })

  it('calls a note without a screen a note about the whole app', () => {
    expect(screenLabel('aligner', null)).toBe('Whole app')
  })
})
