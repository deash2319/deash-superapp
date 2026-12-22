import { describe, expect, it } from 'vitest'
import { editNote } from './feedback-edit-note.use-case'
import type { FeedbackNote } from './feedback-note.entity'
import { createMemoryFeedbackNoteRepository } from './feedback-note.memory-repository'

const note: FeedbackNote = {
  id: 'n1',
  appSlug: 'macros',
  screen: null,
  kind: 'idea',
  body: 'Appear',
  status: 'open',
  createdAt: new Date('2026-12-22T02:15:00Z'),
  doneAt: null,
  closeRemark: null,
  followUpNote: null,
  closedByName: null,
  authorName: null,
  photoPath: null,
  photoUrl: null,
}

const start = (seed: FeedbackNote = note) => {
  const notes = createMemoryFeedbackNoteRepository({ seed: [{ note: seed, isDeleted: false }] })
  return { notes, edit: editNote({ notes }) }
}

describe('editNote', () => {
  it('changes the words, the kind and the remark of a note already sent', async () => {
    const { notes, edit } = start()
    const result = await edit('n1', {
      kind: 'bug',
      body: ' Appearance in Settings can go ',
      remark: ' The pill is enough ',
    })
    expect(result).toMatchObject({
      ok: true,
      value: {
        kind: 'bug',
        body: 'Appearance in Settings can go',
        closeRemark: 'The pill is enough',
      },
    })
    expect(await notes.findById('n1')).toMatchObject({ kind: 'bug', status: 'open' })
  })

  it('clears a blank remark, and keeps where the note stands', async () => {
    const closed = { ...note, status: 'done' as const, doneAt: new Date(), closeRemark: 'Fixed' }
    const { edit } = start(closed)
    const result = await edit('n1', { kind: 'idea', body: 'Appear', remark: '  ' })
    expect(result).toMatchObject({ ok: true, value: { status: 'done', closeRemark: null } })
  })

  it("refuses an empty note, or a won't-do note with no remark", async () => {
    expect(await start().edit('n1', { kind: 'idea', body: ' ', remark: null })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    const wontDo = { ...note, status: 'wont_do' as const, closeRemark: 'No' }
    expect(await start(wontDo).edit('n1', { kind: 'idea', body: 'x', remark: '' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('says when the note is gone', async () => {
    expect(await start().edit('missing', { kind: 'idea', body: 'x', remark: null })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
