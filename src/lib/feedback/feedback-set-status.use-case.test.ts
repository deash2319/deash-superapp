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
  authorName: null,
}
const now = new Date('2026-12-12T10:00:00Z')

describe('setStatus', () => {
  it('marks a note done and opens it again', async () => {
    const notes = createMemoryFeedbackNoteRepository({ seed: [{ note, isDeleted: false }] })
    const set = setStatus({ notes, now: () => now })

    expect(await set('n1', 'done')).toMatchObject({ ok: true, value: { doneAt: now } })
    expect(await notes.findById('n1')).toMatchObject({ status: 'done' })
    expect(await set('n1', 'open')).toMatchObject({ ok: true, value: { doneAt: null } })
  })

  it('refuses a note that is not there', async () => {
    const notes = createMemoryFeedbackNoteRepository()
    expect(await setStatus({ notes, now: () => now })('n1', 'done')).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
