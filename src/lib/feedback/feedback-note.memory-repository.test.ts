import { describe, expect, it } from 'vitest'
import type { FeedbackNote } from './feedback-note.entity'
import {
  createMemoryFeedbackNoteRepository,
  type FeedbackRow,
} from './feedback-note.memory-repository'

const note: FeedbackNote = {
  id: 'n1',
  appSlug: 'aligner',
  screen: null,
  kind: 'idea',
  body: 'Bigger ring',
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

describe('createMemoryFeedbackNoteRepository', () => {
  it('adds, replaces and finds notes', async () => {
    const notes = createMemoryFeedbackNoteRepository()
    await notes.save(note)
    await notes.save({ ...note, body: 'Even bigger ring' })
    expect(await notes.list()).toEqual([{ ...note, body: 'Even bigger ring' }])
    expect(await notes.findById('n1')).toMatchObject({ body: 'Even bigger ring' })
    expect(await notes.findById('missing')).toBeNull()
  })

  it('hides deleted notes from reads until they are restored', async () => {
    const notes = createMemoryFeedbackNoteRepository({ seed: [{ note, isDeleted: false }] })
    await notes.softDelete('n1')
    expect(await notes.list()).toEqual([])
    expect(await notes.findById('n1')).toBeNull()
    await notes.restore('n1')
    expect(await notes.list()).toEqual([note])
  })

  it('reports every row, deleted ones too, after each change', async () => {
    const changes: FeedbackRow[][] = []
    const notes = createMemoryFeedbackNoteRepository({ onChange: (rows) => changes.push(rows) })
    await notes.save(note)
    await notes.softDelete('n1')
    expect(changes).toEqual([[{ note, isDeleted: false }], [{ note, isDeleted: true }]])
  })

  it('ignores a delete or restore for a note it never had', async () => {
    const changes: FeedbackRow[][] = []
    const notes = createMemoryFeedbackNoteRepository({ onChange: (rows) => changes.push(rows) })
    await notes.softDelete('missing')
    await notes.restore('missing')
    expect(changes).toEqual([])
  })

  it('adds a note only when no note, live or deleted, has its id', async () => {
    const notes = createMemoryFeedbackNoteRepository({
      seed: [{ note: { ...note, id: 'gone' }, isDeleted: true }],
    })
    expect(await notes.saveIfNew(note)).toBe(true)
    expect(await notes.saveIfNew({ ...note, body: 'Changed' })).toBe(false)
    expect(await notes.saveIfNew({ ...note, id: 'gone' })).toBe(false)
    expect(await notes.list()).toEqual([note])
  })

  it("lists one app's notes when asked", async () => {
    const notes = createMemoryFeedbackNoteRepository({
      seed: [
        { note, isDeleted: false },
        { note: { ...note, id: 'other', appSlug: 'money' }, isDeleted: false },
      ],
    })
    expect((await notes.list({ appSlug: 'money' })).map((each) => each.id)).toEqual(['other'])
    expect(await notes.list({})).toHaveLength(2)
  })
})
