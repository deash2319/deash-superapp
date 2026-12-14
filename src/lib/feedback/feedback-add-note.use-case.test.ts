import { describe, expect, it } from 'vitest'
import { addNote } from './feedback-add-note.use-case'
import { createMemoryFeedbackNoteRepository } from './feedback-note.memory-repository'

const now = new Date('2026-12-12T10:00:00Z')
const setup = () => {
  const notes = createMemoryFeedbackNoteRepository()
  return { notes, add: addNote({ notes, newId: () => 'n1', now: () => now }) }
}

describe('addNote', () => {
  it('saves an open note with the app and screen it is about', async () => {
    const { notes, add } = setup()
    const result = await add({
      appSlug: 'aligner',
      screen: '/aligner/photos',
      kind: 'bug',
      body: ' Compare loses the second photo ',
    })
    expect(result).toEqual({
      ok: true,
      value: {
        id: 'n1',
        appSlug: 'aligner',
        screen: '/aligner/photos',
        kind: 'bug',
        body: 'Compare loses the second photo',
        status: 'open',
        createdAt: now,
        doneAt: null,
        closeRemark: null,
        closedByName: null,
        authorName: null,
      },
    })
    expect(await notes.list()).toHaveLength(1)
  })

  it('refuses a blank note and saves nothing', async () => {
    const { notes, add } = setup()
    const result = await add({ appSlug: 'aligner', screen: null, kind: 'idea', body: '  ' })
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
    expect(await notes.list()).toEqual([])
  })
})
