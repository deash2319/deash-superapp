import { describe, expect, it } from 'vitest'
import type { FeedbackNote } from './feedback-note.entity'
import { buildFeedbackPrompt, noteRef } from './feedback-prompt'

const note = (overrides: Partial<FeedbackNote>): FeedbackNote => ({
  id: '3f2a91c0-1111-4222-8333-444455556666',
  appSlug: 'aligner',
  screen: '/aligner/photos/compare',
  kind: 'bug',
  body: 'Compare shows two blank boxes.',
  status: 'open',
  createdAt: new Date('2026-12-13T04:00:00Z'),
  doneAt: null,
  closeRemark: null,
  followUpNote: null,
  closedByName: null,
  authorName: 'Ashleigh',
  photoPath: null,
  photoUrl: null,
  ...overrides,
})

const names: Record<string, string> = { aligner: 'Aligner', macros: 'Macros', calendar: 'Calendar' }
const appName = (slug: string) => names[slug] ?? slug

const bug = note({})
const idea = note({
  id: '8b17d2e4-aaaa-4bbb-8ccc-dddd00001111',
  appSlug: 'macros',
  screen: '/macros',
  kind: 'idea',
  body: "Show the week's protein total.",
  createdAt: new Date('2026-12-12T04:00:00Z'),
  authorName: 'Deon',
  photoPath: null,
  photoUrl: null,
})

describe('noteRef', () => {
  it('is the first eight characters of the id', () => {
    expect(noteRef(bug)).toBe('3f2a91c0')
  })
})

describe('buildFeedbackPrompt', () => {
  it('writes the whole prompt in the agreed layout', () => {
    expect(buildFeedbackPrompt({ notes: [idea, bug], appName }))
      .toBe(`# Feedback to work on: deash-superapp
Repo: deash2319/deash-superapp (Next.js 16, Supabase). Read CLAUDE.md first.

## Bugs (fix these first)

B1 · Aligner › Photos › compare · Ashleigh · 13 Dec · ref 3f2a91c0
Compare shows two blank boxes.
→ Reproduce it, find the cause, write a failing test, then fix.

## Ideas

I1 · Macros › Main screen · Deon · 12 Dec · ref 8b17d2e4
Show the week's protein total.
→ Suggest the smallest design. Ask me if anything is unclear.

## House rules
Soft deletes only (is_deleted), no \`function\` keyword, unit tests for
every function, an ADR for any new dependency, one branch per app,
PRs for my review.

## How to work
1. Start with a short plan: each item, your approach, any questions.
2. Wait for my go-ahead, then build.
3. End by listing the refs you finished, so I can close them.`)
  })

  it('numbers each kind on its own, grouped by app and oldest first', () => {
    const prompt = buildFeedbackPrompt({
      notes: [
        note({ id: 'c-newer', appSlug: 'calendar', screen: null, body: 'Late' }),
        note({ id: 'a-second', body: 'Second', createdAt: new Date('2026-12-14T00:00:00Z') }),
        note({ id: 'a-first', body: 'First', createdAt: new Date('2026-12-10T00:00:00Z') }),
      ],
      appName,
    })
    expect(prompt.indexOf('B1 · Aligner')).toBeLessThan(prompt.indexOf('B2 · Aligner'))
    expect(prompt).toMatch(/B1 · Aligner[^\n]*\nFirst/)
    expect(prompt).toMatch(/B2 · Aligner[^\n]*\nSecond/)
    expect(prompt).toMatch(/B3 · Calendar › Whole app/)
  })

  it('leaves out a kind with no notes, and a missing author', () => {
    const prompt = buildFeedbackPrompt({ notes: [{ ...idea, authorName: null }], appName })
    expect(prompt).not.toContain('## Bugs')
    expect(prompt).toContain('I1 · Macros › Main screen · 12 Dec · ref 8b17d2e4')
  })

  it('says when a note has a screenshot to look at on Our Hub', () => {
    const prompt = buildFeedbackPrompt({
      notes: [note({ photoPath: 'n.jpg' })],
      appName: (slug) => slug,
    })
    expect(prompt).toMatch(/ref \w{8} · screenshot on Our Hub/)
  })

  it('tells the IDE what was tried before and what is still wrong on a follow-up', () => {
    const prompt = buildFeedbackPrompt({
      notes: [
        note({
          status: 'follow_up',
          closeRemark: 'Push at rest end',
          followUpNote: 'No buzz on iPhone',
        }),
      ],
      appName,
    })
    expect(prompt).toContain(
      [
        'Compare shows two blank boxes.',
        "Follow-up: the last fix didn't work.",
        'Tried before: Push at rest end',
        'Still wrong: No buzz on iPhone',
        '→ Reproduce it',
      ].join('\n'),
    )
  })

  it('keeps the rules and steps even with nothing chosen', () => {
    const prompt = buildFeedbackPrompt({ notes: [], appName })
    expect(prompt).toContain('## House rules')
    expect(prompt).toContain('## How to work')
    expect(prompt).not.toContain('## Ideas')
  })

  it('changes none of the notes it is given', () => {
    const notes = [bug, idea]
    const before = structuredClone(notes)
    buildFeedbackPrompt({ notes, appName })
    expect(notes).toEqual(before)
  })
})
