import { describe, expect, it } from 'vitest'
import type { FeedbackNote } from './feedback-note.entity'
import { createMemoryFeedbackNoteRepository } from './feedback-note.memory-repository'
import { setStatus } from './feedback-set-status.use-case'

const note: FeedbackNote = {
  id: 'n1',
  appSlug: 'calendar',
  screen: null,
  kind: 'idea',
  body: 'Colour by person',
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
const now = new Date('2026-12-12T10:00:00Z')

describe('setStatus', () => {
  const start = () => {
    const notes = createMemoryFeedbackNoteRepository({ seed: [{ note, isDeleted: false }] })
    return { notes, set: setStatus({ notes, now: () => now }) }
  }

  it('closes a note as done with a remark, and opens it again', async () => {
    const { notes, set } = start()
    expect(await set('n1', { status: 'done', remark: ' Added colours ' })).toMatchObject({
      ok: true,
      value: { status: 'done', doneAt: now, closeRemark: 'Added colours' },
    })
    expect(await notes.findById('n1')).toMatchObject({ status: 'done' })
    expect(await set('n1', { status: 'open' })).toMatchObject({
      ok: true,
      value: { status: 'open', doneAt: null, closeRemark: 'Added colours' },
    })
  })

  it('sends a done note back as a follow-up, and refuses one with nothing said', async () => {
    const { notes, set } = start()
    await set('n1', { status: 'done', remark: 'Added colours' })
    expect(await set('n1', { status: 'follow_up', note: '' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await set('n1', { status: 'follow_up', note: 'Only on the week view' })).toMatchObject({
      ok: true,
      value: {
        status: 'follow_up',
        doneAt: null,
        closeRemark: 'Added colours',
        followUpNote: 'Only on the week view',
      },
    })
    expect(await notes.findById('n1')).toMatchObject({ status: 'follow_up' })
  })

  it("closes a note as won't do only with a remark", async () => {
    const { notes, set } = start()
    expect(await set('n1', { status: 'wont_do', remark: '' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await notes.findById('n1')).toMatchObject({ status: 'open' })
    expect(await set('n1', { status: 'wont_do', remark: 'Too busy a screen' })).toMatchObject({
      ok: true,
      value: { status: 'wont_do', closeRemark: 'Too busy a screen' },
    })
  })

  it('parks a note in the backlog and brings it back to open', async () => {
    const { notes, set } = start()
    expect(await set('n1', { status: 'backlog' })).toMatchObject({
      ok: true,
      value: { status: 'backlog', doneAt: null },
    })
    expect(await notes.findById('n1')).toMatchObject({ status: 'backlog' })
    expect(await set('n1', { status: 'open' })).toMatchObject({ value: { status: 'open' } })
  })

  it('closes a parked note straight from the backlog', async () => {
    const { set } = start()
    await set('n1', { status: 'backlog' })
    expect(await set('n1', { status: 'done' })).toMatchObject({
      value: { status: 'done', doneAt: now },
    })
  })

  it('refuses a note that is not there', async () => {
    const notes = createMemoryFeedbackNoteRepository()
    expect(await setStatus({ notes, now: () => now })('n1', { status: 'done' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
