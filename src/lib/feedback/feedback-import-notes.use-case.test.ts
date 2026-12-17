import { describe, expect, it } from 'vitest'
import { importNotes } from './feedback-import-notes.use-case'
import type { FeedbackNote } from './feedback-note.entity'
import { createMemoryFeedbackNoteRepository } from './feedback-note.memory-repository'

const note = (id: string): FeedbackNote => ({
  id,
  appSlug: 'aligner',
  screen: null,
  kind: 'idea',
  body: `Note ${id}`,
  status: 'open',
  createdAt: new Date('2026-12-12T10:00:00Z'),
  doneAt: null,
  closeRemark: null,
  followUpNote: null,
  closedByName: null,
  authorName: null,
  photoPath: null,
  photoUrl: null,
})

describe('importNotes', () => {
  it('adds the notes and says how many', async () => {
    const notes = createMemoryFeedbackNoteRepository()
    expect(await importNotes({ notes })([note('a'), note('b')])).toEqual({ ok: true, value: 2 })
    expect((await notes.list()).map((saved) => saved.id)).toEqual(['a', 'b'])
  })

  it('adds nothing the second time', async () => {
    const notes = createMemoryFeedbackNoteRepository()
    const run = importNotes({ notes })
    await run([note('a')])
    expect(await run([note('a')])).toEqual({ ok: true, value: 0 })
    expect(await notes.list()).toHaveLength(1)
  })

  it('never brings back a note deleted since', async () => {
    const notes = createMemoryFeedbackNoteRepository({
      seed: [{ note: note('a'), isDeleted: true }],
    })
    expect(await importNotes({ notes })([note('a')])).toEqual({ ok: true, value: 0 })
    expect(await notes.list()).toEqual([])
  })
})
