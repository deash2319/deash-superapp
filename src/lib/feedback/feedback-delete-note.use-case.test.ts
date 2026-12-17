import { describe, expect, it } from 'vitest'
import { deleteNote } from './feedback-delete-note.use-case'
import type { FeedbackNote } from './feedback-note.entity'
import {
  createMemoryFeedbackNoteRepository,
  type FeedbackRow,
} from './feedback-note.memory-repository'
import { restoreNote } from './feedback-restore-note.use-case'

const note: FeedbackNote = {
  id: 'n1',
  appSlug: 'aligner',
  screen: '/aligner',
  kind: 'bug',
  body: 'Ring jumps at midnight',
  status: 'open',
  createdAt: new Date('2026-12-10T10:00:00Z'),
  doneAt: null,
  closeRemark: null,
  followUpNote: null,
  closedByName: null,
  authorName: null,
  photoPath: null,
  photoUrl: null,
}

describe('deleteNote', () => {
  it('hides the note but keeps its row', async () => {
    let saved: FeedbackRow[] = []
    const notes = createMemoryFeedbackNoteRepository({
      seed: [{ note, isDeleted: false }],
      onChange: (rows) => (saved = rows),
    })
    expect(await deleteNote({ notes })('n1')).toEqual({ ok: true, value: undefined })
    expect(await notes.list()).toEqual([])
    expect(saved).toEqual([{ note, isDeleted: true }])
  })

  it('refuses a note that is already gone', async () => {
    const notes = createMemoryFeedbackNoteRepository({ seed: [{ note, isDeleted: true }] })
    expect(await deleteNote({ notes })('n1')).toEqual({ ok: false, error: 'not-found' })
  })
})

describe('restoreNote', () => {
  it('brings a deleted note back', async () => {
    const notes = createMemoryFeedbackNoteRepository({ seed: [{ note, isDeleted: true }] })
    expect(await restoreNote({ notes })('n1')).toEqual({ ok: true, value: undefined })
    expect(await notes.list()).toEqual([note])
  })

  it('refuses a note that never existed', async () => {
    const notes = createMemoryFeedbackNoteRepository()
    expect(await restoreNote({ notes })('n1')).toEqual({ ok: false, error: 'not-found' })
  })
})
